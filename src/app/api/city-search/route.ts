import { NextResponse } from "next/server";

const CENSUS_PLACES_LAYERS = [
  "https://tigerweb.geo.census.gov/arcgis/rest/services/Census2020/Places_CouSub_ConCity_SubMCD/MapServer/4/query",
  "https://tigerweb.geo.census.gov/arcgis/rest/services/Census2020/Places_CouSub_ConCity_SubMCD/MapServer/5/query",
];

const STATE_ABBREVIATIONS: Record<string, string> = {
  "01": "AL", "02": "AK", "04": "AZ", "05": "AR", "06": "CA", "08": "CO", "09": "CT", "10": "DE", "11": "DC", "12": "FL",
  "13": "GA", "15": "HI", "16": "ID", "17": "IL", "18": "IN", "19": "IA", "20": "KS", "21": "KY", "22": "LA", "23": "ME",
  "24": "MD", "25": "MA", "26": "MI", "27": "MN", "28": "MS", "29": "MO", "30": "MT", "31": "NE", "32": "NV", "33": "NH",
  "34": "NJ", "35": "NM", "36": "NY", "37": "NC", "38": "ND", "39": "OH", "40": "OK", "41": "OR", "42": "PA", "44": "RI",
  "45": "SC", "46": "SD", "47": "TN", "48": "TX", "49": "UT", "50": "VT", "51": "VA", "53": "WA", "54": "WV", "55": "WI", "56": "WY",
};

function escapeSql(value: string) {
  return value.replace(/'/g, "''");
}

export async function GET(request: Request) {
  const rawQuery = new URL(request.url).searchParams.get("q")?.trim() || "";

  if (rawQuery.length < 2 || rawQuery.length > 100) {
    return NextResponse.json({ suggestions: [] });
  }

  const parts = rawQuery.split(",").map((part) => part.trim()).filter(Boolean);
  const city = parts[0] || rawQuery;
  const state = parts[1]?.toUpperCase() || "";
  const stateFips = Object.entries(STATE_ABBREVIATIONS).find(([, abbreviation]) => abbreviation === state)?.[0];
  const where = `UPPER(BASENAME) LIKE '${escapeSql(city.toUpperCase())}%'${stateFips ? ` AND STATE='${stateFips}'` : ""}`;
  const params = new URLSearchParams({
    where,
    outFields: "BASENAME,NAME,STATE",
    returnGeometry: "false",
    resultRecordCount: "50",
    orderByFields: "BASENAME ASC",
    f: "json",
  });

  try {
    const responses = await Promise.all(CENSUS_PLACES_LAYERS.map((layer) => fetch(`${layer}?${params.toString()}`, {
      next: { revalidate: 86400 },
    })));

    if (responses.some((response) => !response.ok)) {
      return NextResponse.json({ error: "City search service unavailable." }, { status: 502 });
    }

    const datasets = await Promise.all(responses.map((response) => response.json()));
    const suggestions = new Map<string, { name: string; state: string; label: string }>();

    for (const dataset of datasets) {
      for (const feature of dataset?.features ?? []) {
        const attributes = feature?.attributes ?? {};
        const name = String(attributes.BASENAME || "").trim();
        const abbreviation = STATE_ABBREVIATIONS[String(attributes.STATE || "").trim()] || "";

        if (name && abbreviation) {
          const label = `${name}, ${abbreviation}`;
          suggestions.set(label.toLowerCase(), { name, state: abbreviation, label });
        }
      }
    }

    return NextResponse.json(
      { suggestions: Array.from(suggestions.values()).sort((left, right) => left.label.localeCompare(right.label)).slice(0, 12) },
      { headers: { "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800" } },
    );
  } catch {
    return NextResponse.json({ error: "City search service unavailable." }, { status: 502 });
  }
}
