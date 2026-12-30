"use client";

import { motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { FadeUp } from "@/components/ui/fade-up";
import { SectionHeading } from "@/components/ui/section-heading";

type ApplianceCard = {
  name: string;
  slug: string;
  image: string;
  href?: string;
};

const appliances: ApplianceCard[] = [
  {
    name: "Refrigerator",
    slug: "refrigerator",
    image: "/appliances/refrigerator.png",
    href: "/refrigerator-repair-charlotte-nc",
  },
  {
    name: "Washer",
    slug: "washer",
    image: "/appliances/washer.png",
    href: "/washer-repair-charlotte-nc",
  },
  {
    name: "Dryer",
    slug: "dryer",
    image: "/appliances/dryer.png",
    href: "/dryer-repair-charlotte-nc",
  },
  {
    name: "Dishwasher",
    slug: "dishwasher",
    image: "/appliances/dishwasher.png",
    href: "/dishwasher-repair-charlotte-nc",
  },
  {
    name: "Oven",
    slug: "oven",
    image: "/appliances/oven.png",
    href: "/oven-repair-charlotte-nc",
  },
  {
    name: "Cooktop",
    slug: "cooktop",
    image: "/appliances/cooktop.png",
    href: "/cooktop-repair-charlotte-nc",
  },
  {
    name: "Freezer",
    slug: "freezer",
    image: "/appliances/freezer.png",
    href: "/freezer-repair-charlotte-nc",
  },
  {
    name: "Ice Machine",
    slug: "ice-machine",
    image: "/appliances/ice-machine.png",
    href: "/ice-machine-repair-charlotte-nc",
  },
  {
    name: "Wine Cooler",
    slug: "wine-cooler",
    image: "/appliances/wine-cooler.png",
    href: "/wine-cooler-repair-charlotte-nc",
  },
  {
    name: "Commercial Refrigerator",
    slug: "commercial-refrigerator",
    image: "/appliances/commercial-refrigerator.png",
    href: "/commercial-refrigerator-repair-charlotte-nc",
  },
];

export function AppliancesSection() {
  return (
    <section id="appliances" className="bg-[#f2f7fc] py-20">
      <div className="container-shell">
        <FadeUp>
          <SectionHeading
            eyebrow="Appliances We Repair"
            title="Reliable service for all major home and commercial appliances"
            description="Choose your appliance to explore common problems and request service."
          />
        </FadeUp>
        <div className="mt-10 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-5">
          {appliances.map((item, index) => {
            const cardBody = (
              <>
                <div className="home-photo-tile relative w-full">
                  <Image
                    src={item.image}
                    alt={`${item.name} appliance we repair`}
                    fill
                    className="object-contain object-center p-2 sm:p-3"
                    sizes="(max-width: 1023px) 50vw, (max-width: 1279px) 33vw, 20vw"
                  />

                </div>
                <div className="px-1 pb-5 pt-2">
                  <h3 className="text-xs font-semibold leading-snug text-foreground sm:text-sm">
                    {item.name}
                  </h3>
                  {item.href ? (
                    <p className="mt-1 text-[11px] font-medium text-primary sm:text-xs">
                      View repair service <span aria-hidden className="inline-block transition-transform group-hover:translate-x-1">→</span>
                    </p>
                  ) : null}
                </div>
              </>
            );

            return (
              <motion.article
                key={item.slug}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.4, delay: index * 0.05 }}
                whileHover={{ y: -5 }}
                className="group overflow-hidden rounded-lg border border-border bg-surface text-center shadow-sm transition-shadow hover:shadow-md sm:rounded-2xl"
              >
                {item.href ? (
                  <Link href={item.href} className="block">
                    {cardBody}
                  </Link>
                ) : (
                  cardBody
                )}
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
