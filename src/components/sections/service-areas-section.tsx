import Link from "next/link";
import { isTriadCity, triadZips } from "@/content/triad";
import { charlotteZips } from "@/content/charlotte-zips";
import { ServiceAreaCarousel } from "./service-area-carousel";
import { serviceAreaPagesDirectory } from "@/content/service-areas";
import { FadeUp } from "@/components/ui/fade-up";
import { SectionHeading } from "@/components/ui/section-heading";

const triadAreaSlugs = [
  "appliance-repair-greensboro-nc",
  "appliance-repair-winston-salem-nc",
] as const;

export function ServiceAreasSection() {
  const triadAreas = triadAreaSlugs
    .map((slug) => serviceAreaPagesDirectory.find((area) => area.slug === slug))
    .filter((area): area is (typeof serviceAreaPagesDirectory)[number] => Boolean(area));

  const zipDirectory: Record<string, string[]> = { ...triadZips, ...charlotteZips };
  const areas = serviceAreaPagesDirectory.map(({ city, label, state, slug }) => ({
    city, label, slug,
    region: isTriadCity(city) ? "triad" : state === "SC" ? "sc" : "charlotte",
    zips: zipDirectory[city] ?? [],
  }));

  return (
    <section id="service-areas" className="bg-background py-14 sm:py-18">
      <div className="container-shell">
        <FadeUp>
          <SectionHeading
            eyebrow="Service Areas"
            title="Local appliance repair in Greater Charlotte and the Triad"
            description="Choose your closest area for local service notes, coverage details, and scheduling information."
          />
        </FadeUp>

        {triadAreas.length > 0 ? (
          <FadeUp delay={0.04}>
            <div className="mx-auto mt-8 max-w-6xl rounded-3xl border border-primary/10 bg-[linear-gradient(135deg,rgba(15,42,86,0.055),rgba(255,255,255,0.98)_48%,rgba(207,36,49,0.06))] p-5 shadow-sm sm:p-8">
              <div className="mx-auto max-w-3xl text-center">
                <p className="text-xs font-bold uppercase tracking-[0.22em] text-accent">
                  New service areas
                </p>
                <h3 className="mt-3 text-2xl font-black tracking-tight text-primary sm:text-3xl">
                  Now serving the Triad
                </h3>
                <p className="mt-3 text-sm leading-7 text-muted sm:text-base">
                  Appliance repair coverage is expanding to Greensboro and Winston-Salem, with
                  appointment timing confirmed by service address and route availability.
                </p>
              </div>

              <div className="mt-6 grid gap-4 md:grid-cols-2">
                {triadAreas.map((area) => (
                  <Link
                    key={area.slug}
                    href={`/${area.slug}`}
                    className="group rounded-2xl border border-border bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-md sm:p-6"
                  >
                    <span className="text-[0.65rem] font-bold uppercase tracking-[0.2em] text-accent">
                      Triad service area
                    </span>
                    <span className="mt-3 block text-xl font-black text-primary sm:text-2xl">
                      {area.label}
                    </span>
                    <span className="mt-2 block text-sm leading-6 text-muted">
                      Local appliance repair help for kitchen, laundry, cooling, and freezer
                      concerns.
                    </span>
                    <span className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-primary transition group-hover:gap-3">
                      View service area <span aria-hidden>→</span>
                    </span>
                  </Link>
                ))}
              </div>

              <p className="mx-auto mt-6 max-w-4xl text-center text-sm leading-7 text-muted sm:text-base">
                Homeowners looking for appliance repair in{" "}
                <Link
                  href="/appliance-repair-greensboro-nc"
                  className="font-semibold text-primary underline decoration-primary/30 underline-offset-4 hover:decoration-primary"
                >
                  Greensboro
                </Link>{" "}
                or{" "}
                <Link
                  href="/appliance-repair-winston-salem-nc"
                  className="font-semibold text-primary underline decoration-primary/30 underline-offset-4 hover:decoration-primary"
                >
                  Winston-Salem
                </Link>{" "}
                can request help with refrigerators, washers, dryers, dishwashers, ovens,
                cooktops, freezers, ice machines, and wine coolers. Share your service address
                and appliance details so we can confirm route availability.
              </p>
            </div>
          </FadeUp>
        ) : null}

        <ServiceAreaCarousel areas={areas} />
      </div>
    </section>
  );
}
