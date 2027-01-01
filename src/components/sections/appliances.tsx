"use client";

import { useHomeArea } from "./home-area";
import { motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { FadeUp } from "@/components/ui/fade-up";
import { SectionHeading } from "@/components/ui/section-heading";
import { appliances } from "@/content/appliance-directory";

export function AppliancesSection() {
  const { slug } = useHomeArea();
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
                  <Link href={slug ? item.href + "#area=" + slug : item.href} className="block">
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
