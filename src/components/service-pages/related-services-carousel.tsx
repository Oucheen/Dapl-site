"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useServiceHref } from "../sections/local-navigation";
import Link from "next/link";
import Image from "next/image";
import type { ServicePageDirectoryItem } from "@/content/service-pages";

type RelatedServicesCarouselProps = {
  items: ServicePageDirectoryItem[];
};

export function RelatedServicesCarousel({ items }: RelatedServicesCarouselProps) {
  const href = useServiceHref();

  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollState = useCallback(() => {
    const element = scrollRef.current;

    if (!element) {
      return;
    }

    const maxScrollLeft = element.scrollWidth - element.clientWidth;
    setCanScrollLeft(element.scrollLeft > 8);
    setCanScrollRight(element.scrollLeft < maxScrollLeft - 8);
  }, []);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    const observer = new ResizeObserver(updateScrollState);
    observer.observe(element);
    return () => observer.disconnect();
  }, [updateScrollState]);

  const scrollByCardWidth = (direction: "prev" | "next") => {
    const element = scrollRef.current;
    if (!element) {
      return;
    }

    const card = element.querySelector<HTMLElement>("[data-related-card]");
    const isDesktop = window.matchMedia("(min-width: 768px)").matches;
    const gap = isDesktop ? 20 : 16;
    const amount = (card?.offsetWidth ?? 320) + gap;

    element.scrollBy({
      left: direction === "next" ? amount : -amount,
      behavior: "auto",
    });
  };

  return (
    <div className="relative mt-10">
      <div className="mb-5 hidden items-center justify-end gap-3 md:flex">
        <button
          type="button"
          onClick={() => scrollByCardWidth("prev")}
          disabled={!canScrollLeft}
          className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-primary/15 bg-white text-lg font-semibold text-primary shadow-sm transition hover:-translate-y-0.5 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:translate-y-0"
          aria-label="Scroll related services left"
        >
          {"\u2190"}
        </button>
        <button
          type="button"
          onClick={() => scrollByCardWidth("next")}
          disabled={!canScrollRight}
          className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-primary/15 bg-white text-lg font-semibold text-primary shadow-sm transition hover:-translate-y-0.5 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:translate-y-0"
          aria-label="Scroll related services right"
        >
          {"\u2192"}
        </button>
      </div>

      <p className="mb-4 text-center text-xs font-semibold uppercase tracking-[0.18em] text-primary/55 md:hidden">
        {"\u2190"} Swipe for more {"\u2192"}
      </p>

      <div
        ref={scrollRef} onScroll={updateScrollState}
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto py-3 motion-safe:scroll-smooth md:gap-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map(item => (
          <Link key={item.slug} href={href("/" + item.slug)} data-related-card
            className="flex w-44 shrink-0 snap-start flex-col items-center justify-center gap-3 rounded-2xl border border-border bg-white p-4 text-center text-sm font-bold text-primary shadow-sm transition hover:shadow-md motion-safe:hover:-translate-y-1 md:w-52">
            <Image src={"/appliances/" + item.slug.replace("-repair-charlotte-nc", "") + ".png"} alt="" width={90} height={90} className="size-20 object-contain" />
            {item.applianceName} Repair
          </Link>
        ))}
      </div>
    </div>
  );
}
