// Run from the project root with Node 22 and curl. No network required by the site.
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdir, writeFile } from "node:fs/promises";
import coverage from "../src/content/coverage.json" with { type: "json" };

const root = "https://tigerweb.geo.census.gov/arcgis/rest/services/Census2020/";
async function query(layer, where, outFields, offset) {
  const params = new URLSearchParams({
    where,
    outFields,
    outSR: "4326",
    f: "geojson",
    ...(offset
      ? { maxAllowableOffset: String(offset) }
      : { returnGeometry: "false" }),
  });
  const { stdout } = await promisify(execFile)(
    "curl",
    ["-fsS", "--retry", "2", root + layer + "/query?" + params],
    { maxBuffer: 20000000 },
  );
  const data = JSON.parse(stdout);
  if (!data.features || data.exceededTransferLimit)
    throw Error(layer + JSON.stringify(data.error));
  return data.features;
}
// Local equirectangular projection at 35.5° N, rounded to ~110m.
function point([lon, lat]) {
  return [
    Math.round((Number(lon) + 81) * 814),
    Math.round((36.5 - Number(lat)) * 1000),
  ];
}
function path({ geometry: g }) {
  const rings = g.type === "Polygon" ? g.coordinates : g.coordinates.flat();
  return rings.map((r) => "M" + r.map(point).join(" ") + "Z").join("");
}
const states = "STATE IN ('37','45')";
const names =
  "Charlotte,Greensboro,Winston-Salem,Matthews,Huntersville,Fort Mill,Waxhaw,Concord,Cornelius,Davidson,Weddington,Mint Hill,Indian Trail,Harrisburg,Monroe,Indian Land,Tega Cay,Stallings,Rock Hill,High Point,Clemmons,Lexington,Salisbury,Mocksville,Thomasville,Kernersville,Advance,Jamestown,Belmont,China Grove,Cramerton,Gastonia,Kannapolis,Landis,McAdenville,Midland,Mooresville,Mount Holly,Pineville,Lake Park,Wesley Chapel,Unionville,Marvin";
const places =
  states + " AND BASENAME IN ('" + names.split(",").join("','") + "')";
const codes = Object.values(coverage).flat();
const [outline, counties, cities, cdps, zips] = await Promise.all([
  query("State_County/MapServer/0", states, "STATE", 0.006),
  query("State_County/MapServer/1", states, "STATE", 0.003),
  ...[4, 5].map((i) =>
    query(
      "Places_CouSub_ConCity_SubMCD/MapServer/" + i,
      places,
      "BASENAME,STATE,INTPTLAT,INTPTLON",
    ),
  ),
  query(
    "tigerWMS_Census2020/MapServer/84",
    "ZCTA5 IN ('" + codes.join("','") + "')",
    "ZCTA5",
    0.00065,
  ),
]);
const points = {};
for (const { properties: p } of [...cdps, ...cities]) {
  const xy = point([p.INTPTLON, p.INTPTLAT]);
  if (Math.abs(xy[0]) < 1300 && xy[1] > 100 && xy[1] < 1800)
    points[p.BASENAME] = xy;
}
console.log(points, outline.length, counties.length, zips.length);
if (outline.length !== 2 || zips.length < 85 || !points.Charlotte)
  throw Error("Incomplete Census response");
const dir = "public/maps/";
await mkdir(dir, { recursive: true });
async function save(name, data) {
  await writeFile(dir + name + ".json", JSON.stringify(data) + "\n");
}
await save("carolinas", {
  states: outline.map(path),
  counties: counties.map(path).join(""),
  points,
});
for (const [region, list] of Object.entries(coverage)) {
  const polygons = Object.fromEntries(
    zips
      .filter((f) => list.includes(f.properties.ZCTA5))
      .map((f) => [f.properties.ZCTA5, path(f)]),
  );
  console.log(
    region,
    "without ZCTA",
    list.filter((z) => !polygons[z]),
  );
  await save(region, polygons);
}
