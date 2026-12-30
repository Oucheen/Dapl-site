import { localAreas } from "@/content/local-directory";
import { ServiceAreaCarousel } from "./service-area-carousel";
import geography from "../../../public/maps/carolinas.json";
import { otherPoints } from "@/content/coverage-points";
export function ServiceAreasSection() {
  const points: Record<string, number[]> = {
    ...geography.points,
    ...otherPoints,
  };
  const areas = localAreas.map(
    ({ city, label, state, zips, slug, region }) => ({
      city,
      label,
      state,
      zips,
      slug,
      point: points[city],
      region:
        region === "Piedmont Triad"
          ? "triad"
          : state === "SC"
            ? "sc"
            : "charlotte",
    }),
  );
  return (
    <section id="service-areas">
      <ServiceAreaCarousel areas={areas} />
    </section>
  );
}
