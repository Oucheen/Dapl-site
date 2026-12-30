"use client";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Search } from "lucide-react";
import { brandPagesDirectory as brands } from "@/content/brand-directory";

export function BrandsSection() {
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(false);
  const matches = brands.filter((b) =>
    b.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <section id="brands" className="bg-white py-12 lg:py-20">
      <div className="container-shell flex flex-wrap items-center justify-between gap-5">
        <div>
          <p className="home-kicker">Brands</p>
          <h2>Find your appliance brand</h2>
        </div>
        <label className="home-search">
          <Search size={18} />
          <input
            type="search"
            aria-label="Search brands"
            placeholder={`Search all ${brands.length} brands`}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setExpanded(false);
            }}
          />
        </label>
      </div>
      <div className="mx-auto my-7 grid w-[96%] grid-cols-3 gap-2 px-2 sm:gap-4 lg:grid-cols-6">
        {matches.map((b, i) => (
          <Link
            key={b.slug}
            href={`/brands/${b.slug}`}
            prefetch={false}
            hidden={!query && !expanded && i >= 6}
            className="home-brand"
            aria-label={b.name + " appliance repair in NC and SC"}
          >
            <Image
              width={220}
              height={90}
              unoptimized
              src={b.logo}
              alt={b.name + " logo"}
              className="h-10 w-full object-contain md:h-16"
            />
          </Link>
        ))}
      </div>
      {!matches.length && (
        <p role="status" className="text-center">
          No matching brands.{" "}
          <a className="underline" href="#contact">
            Ask about your appliance
          </a>
        </p>
      )}
      {!query && (
        <button
          className="mx-auto block rounded-full border border-border px-6 py-3 text-sm font-bold text-primary hover:border-blue-500"
          aria-expanded={expanded}
          onClick={() => {
            if (expanded) document.getElementById("brands")?.scrollIntoView();
            setExpanded(!expanded);
          }}
        >
          {expanded ? "Show fewer ↑" : `View all ${brands.length} brands ↓`}
        </button>
      )}
    </section>
  );
}
