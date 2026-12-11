import { NextResponse } from "next/server";

const CENSUS_PLACES_LAYERS = [
  "https://tigerweb.geo.census.gov/arcgis/rest/services/Census2020/Places_CouSub_ConCity_SubMCD/MapServer/4/query",
  "https://tigerweb.geo.census.gov/arcgis/rest/services/Census2020/Places_CouSub_ConCity_SubMCD/MapServer/5/query",
];
const STATE_FIPS: Record<string, string> = {
  AL: "01", AK: "02", AZ: "04", AR: "05", CA: "06", CO: "08", CT: "09", DE: "10", DC: "11", FL: "12",
  GA: "13", HI: "15", ID: "16", IL: "17", IN: "18", IA: "19", KS: "20", KY: "21", LA: "22", ME: "23",
  MD: "24", MA: "25", MI: "26", MN: "27", MS: "28", MO: "29", MT: "30", NE: "31", NV: "32", NH: "33",
  NJ: "34", NM: "35", NY: "36", NC: "37", ND: "38", OH: "39", OK: "40", OR: "41", PA: "42", RI: "44",
  SC: "45", SD: "46", TN: "47", TX: "48", UT: "49", VT: "50", VA: "51", WA: "53", WV: "54", WI: "55", WY: "56",
};

function escapeSql(value: string) {
  return value.replace(/'/g, "''");
}

export async function GET(request: Request) {
  const rawQuery = new URL(request.url).searchParams.get("city")?.trim() || "";

  if (rawQuery.length < 2 || rawQuery.length > 100) {
    return NextResponse.json({ error: "Enter a city name." }, { status: 400 });
  }

  const parts = rawQuery.split(",").map((part) => part.trim()).filter(Boolean);
  const city = parts[0] || rawQuery;
  const state = parts[1]?.toUpperCase() || "";
  const stateFips = STATE_FIPS[state];
  const where = `BASENAME='${escapeSql(city)}'${stateFips ? ` AND STATE='${stateFips}'` : ""}`;
  const params = new URLSearchParams({
    where,
    outFields: "BASENAME,NAME,STATE",
    outSR: "4326",
    returnGeometry: "true",
    resultRecordCount: "20",
    f: "geojson",
  });

  try {
    const responses = await Promise.all(CENSUS_PLACES_LAYERS.map((layer) => fetch(`${layer}?${params.toString()}`, {
      next: { revalidate: 86400 },
    })));

    if (responses.some((response) => !response.ok)) {
      return NextResponse.json({ error: "City boundary service unavailable." }, { status: 502 });
    }

    const datasets = await Promise.all(responses.map((response) => response.json()));
    const data = {
      features: datasets.flatMap((dataset) => dataset?.features ?? []),
    };

    if (!data?.features?.length) {
      return NextResponse.json({ error: "City boundary not found. Try City, State." }, { status: 404 });
    }

    return NextResponse.json(
      { ...data, label: parts.length > 1 ? `${city}, ${state}` : city },
      { headers: { "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800" } },
    );
  } catch {
    return NextResponse.json({ error: "City boundary service unavailable." }, { status: 502 });
  }
}
