import { brandPagesDirectory } from "./brand-directory";
import geography from "../../public/maps/carolinas.json";
import { otherPoints } from "./coverage-points";
import { serviceAreaPages } from "./service-areas";
import { charlotteZips, poBoxZips } from "./charlotte-zips";
import { isTriadCity, triadZips } from "./triad";

const favorites = ["Samsung", "LG", "Bosch", "Whirlpool", "GE", "KitchenAid"];
const rank = (name: string) =>
  favorites.includes(name) ? favorites.indexOf(name) : favorites.length;
export const localBrands = brandPagesDirectory
  .map(({ name, logo, slug }) => ({ name, logo, slug }))
  .sort((a, b) => rank(a.name) - rank(b.name));

const codes: Record<string, string[]> = { ...charlotteZips, ...triadZips };
const points: Record<string, number[]> = {
  ...geography.points,
  ...otherPoints,
};
function nearest(city: string) {
  const [x, y] = points[city];
  const distance = (to: string) =>
    Math.hypot(points[to][0] - x, points[to][1] - y);
  return serviceAreaPages
    .map((a) => a.city)
    .filter((n) => n !== city && isTriadCity(n) === isTriadCity(city))
    .sort((a, b) => distance(a) - distance(b))
    .slice(0, 6);
}
export const localAreas = serviceAreaPages.map(({ city, state, slug }) => ({
  city,
  state,
  slug,
  label: city + ", " + state,
  nearby: nearest(city),
  region:
    state === "SC"
      ? "South Carolina"
      : isTriadCity(city)
        ? "Piedmont Triad"
        : "Greater Charlotte",
  zips: codes[city].filter((z) => !poBoxZips.includes(z)),
}));
