"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";
import { ArrowRight, MapPin, Search, X } from "lucide-react";
import { appliances } from "@/content/appliance-directory";
import { brandPagesDirectory } from "@/content/brand-directory";
import { useBrandHref, useLocalArea, useServiceHref } from "./local-navigation";
import styles from "./service-menu.module.css";

export type MenuType = "appliances" | "brands";
const brands = [...brandPagesDirectory].sort((a, b) => a.name.localeCompare(b.name, "en"));
const popular = ["Samsung", "LG", "Whirlpool", "Bosch", "GE", "KitchenAid"]
  .flatMap(name => brands.filter(b => b.name === name));

const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

export function ServiceMenu({ kind, close, mobile = false }: {
  kind: MenuType;
  close: () => void;
  mobile?: boolean;
}) {
  const results = useRef<HTMLDivElement>(null);
  const path = usePathname();
  const serviceHref = useServiceHref();
  const brandHref = useBrandHref();
  const { area } = useLocalArea();
  const [query, setQuery] = useState("");
  const term = normalize(query);
  const matches = brands.filter(b => normalize(b.name === "GE" ? "GE General Electric" : b.name).includes(term));
  const title = kind === "brands" ? "Brands" : "Appliances";

  function brandLink(b: typeof brands[number], logo: boolean) {
    const url = "/brands/" + b.slug;
    return (
      <Link key={b.slug} href={brandHref(url)} onClick={close} prefetch={false}
        aria-current={path === url ? "page" : undefined} aria-label={b.name + " Appliance Repair"}>
        {logo ? <Image alt="" src={b.logo} width={100} height={38} /> : b.name}
      </Link>
    );
  }

  return (
    <>
      <div className={styles.content}>
        <div className={styles.heading}>
          <h2>{title}</h2>
          {kind === "brands" && (
            <label className={styles.search}>
              <Search size={18} aria-hidden />
              <input type="search" placeholder="Search brands" aria-label="Search brands" value={query}
                onChange={e => setQuery(e.target.value)}
                onKeyDown={e => {
                  if (e.key === "Enter" && term && matches.length === 1) {
                    results.current?.querySelector("a")?.click();
                  }
                }} />
            </label>
          )}
          {!mobile && <button type="button" className={styles.close} aria-label="Close menu" onClick={close}><X size={18} /></button>}
        </div>
        {kind === "appliances" ? (
          <div className={styles.appliances}>
            {appliances.map(a => (
              <Link key={a.slug} href={serviceHref(a.href)} prefetch={false} onClick={close}
                aria-current={path === a.href ? "page" : undefined} aria-label={a.name + " Repair"}>
                <Image src={a.image} alt="" width={48} height={48} />
                {a.name}
                <ArrowRight size={16} aria-hidden />
              </Link>
            ))}
          </div>
        ) : (
          <>
            {!term && <>
              <h3>Popular brands</h3>
              <div className={styles.popular}>{popular.map(b => brandLink(b, true))}</div>
            </>}
            <div className={styles.count}>
              <h3>{term ? "Matching brands" : "All brands · A–Z"}</h3>
              <span role="status">{matches.length} of {brands.length}</span>
            </div>
            <div className={styles.brands} ref={results}>{matches.map(b => brandLink(b, false))}</div>
            {!matches.length && <p className={styles.empty}>No matches found. <button type="button" onClick={() => setQuery("")}>Clear search</button></p>}
          </>
        )}
      </div>
      <div className={styles.foot}>
        {area && <span><MapPin size={16} aria-hidden />{area.label}</span>}
        <Link href={"/#" + kind} onClick={close} prefetch={false}>View all {kind} <ArrowRight size={15} aria-hidden /></Link>
      </div>
    </>
  );
}
