import { NextResponse } from "next/server";

const CENSUS_ZCTA_LAYER = "https://tigerweb.geo.census.gov/arcgis/rest/services/Census2020/tigerWMS_Census2020/MapServer/84/query";

export async function GET(request: Request) {
  const zipCode = new URL(request.url).searchParams.get("zip")?.trim() || "";

  if (!/^\d{5}$/.test(zipCode)) {
    return NextResponse.json({ error: "ZIP code must contain 5 digits." }, { status: 400 });
  }

  const params = new URLSearchParams({
    where: `ZCTA5='${zipCode}'`,
    outFields: "ZCTA5,NAME",
    outSR: "4326",
    returnGeometry: "true",
    f: "geojson",
  });

  try {
    const response = await fetch(`${CENSUS_ZCTA_LAYER}?${params.toString()}`, {
      next: { revalidate: 86400 },
    });

    if (!response.ok) {
      return NextResponse.json({ error: "ZIP boundary service unavailable." }, { status: 502 });
    }

    const data = await response.json();

    if (!data?.features?.length) {
      return NextResponse.json({ error: "ZIP boundary not found." }, { status: 404 });
    }

    return NextResponse.json(data, {
      headers: { "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800" },
    });
  } catch {
    return NextResponse.json({ error: "ZIP boundary service unavailable." }, { status: 502 });
  }
}
