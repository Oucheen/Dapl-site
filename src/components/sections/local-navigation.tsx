"use client";

import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ChevronLeft, ChevronRight, MapPin, X } from "lucide-react";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import styles from "./local-navigation.module.css";

export type LocalArea = {
  city: string;
  label: string;
  state: "NC" | "SC";
  slug: string;
  region: string;
  nearby: string[];
  zips: string[];
};
type Brand = { name: string; slug: string; logo: string };
type Local = {
  area?: LocalArea;
  areas: LocalArea[];
  brands: Brand[];
  select: (area: LocalArea) => void;
};
const Context = createContext<Local>({
  areas: [],
  brands: [],
  select: () => {},
});
export const useLocalArea = () => useContext(Context);
export function LocalNavigation({
  areas,
  brands,
  city,
  children,
}: {
  areas: LocalArea[];
  brands: Brand[];
  city?: string;
  children: ReactNode;
}) {
  const [chosen, setChosen] = useState(city);
  const area = areas.find((a) => a.city === chosen);
  useEffect(() => {
    if (city) return;
    function read() {
      const slug = location.hash.slice(6);
      if (location.hash.startsWith("#area="))
        setChosen(areas.find((a) => a.slug === slug)?.city);
      else if (!location.hash) setChosen(undefined);
    }
    const frame = requestAnimationFrame(read);
    window.addEventListener("hashchange", read);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", read);
    };
  }, [areas, city]);
  function select(next: LocalArea) {
    setChosen(next.city);
    if (!city) window.history.replaceState(null, "", "#area=" + next.slug);
  }
  return (
    <Context.Provider value={{ areas, brands, area, select }}>
      {children}
    </Context.Provider>
  );
}

export function useBrandHref() {
  const { area } = useLocalArea();
  return (url: string) =>
    area && url.startsWith("/brands/") ? url + "#area=" + area.slug : url;
}

export function Directory({
  mode,
  children,
  className,
  onSelect,
  zip,
}: {
  mode: "brands" | "cities" | "change";
  children: ReactNode;
  className?: string;
  onSelect?: () => void;
  zip?: string;
}) {
  const { areas, brands, select } = useLocalArea();
  const href = useBrandHref();
  const dialog = useRef<HTMLDialogElement>(null);
  const [opened, setOpened] = useState(false);
  const [query, setQuery] = useState("");
  const term = query.toLowerCase().trim();
  const matches =
    mode === "brands"
      ? brands.filter((b) => b.name.toLowerCase().includes(term))
      : areas.filter(
          (a) =>
            (!zip || a.zips.includes(zip)) &&
            (a.label.toLowerCase().includes(term) ||
              a.zips.some((z) => z.startsWith(term))),
        );
  const title = mode === "brands" ? "Choose a brand" : "Choose a service area";
  function close() {
    dialog.current?.close();
    setOpened(false);
    setQuery("");
  }
  return (
    <>
      <button
        type="button"
        className={className}
        aria-haspopup="dialog"
        onClick={() => {
          setQuery(zip ?? "");
          setOpened(true);
          dialog.current?.showModal();
        }}
      >
        {children}
      </button>
      <dialog
        className={styles.dialog}
        ref={dialog}
        aria-label={title}
        onCancel={close}
      >
        <div className={styles.top}>
          <h2>{title}</h2>
          <button
            type="button"
            className={styles.arrow}
            aria-label="Close"
            onClick={close}
          >
            <X size={18} />
          </button>
        </div>
        <input
          type="search"
          aria-label={title}
          placeholder={
            mode === "brands" ? "Search by brand" : "Search by city or ZIP"
          }
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className={styles.list}>
          {opened &&
            matches.map((item) =>
              "name" in item ? (
                <Link
                  key={item.slug}
                  href={href("/brands/" + item.slug)}
                  prefetch={false}
                  onClick={close}
                >
                  {item.name}
                </Link>
              ) : mode === "cities" ? (
                <Link
                  key={item.slug}
                  href={"/" + item.slug}
                  prefetch={false}
                  onClick={close}
                >
                  {item.label}
                </Link>
              ) : (
                <button
                  type="button"
                  key={item.slug}
                  onClick={() => {
                    select(item);
                    onSelect?.();
                    close();
                  }}
                >
                  {item.label}
                </button>
              ),
            )}
          {!matches.length && <p role="status">No matches found.</p>}
        </div>
      </dialog>
    </>
  );
}

export function LocalCarousel({ brand }: { brand?: string }) {
  const { area, areas, brands } = useLocalArea();
  const href = useBrandHref();
  const rail = useRef<HTMLDivElement>(null);
  function slide(dir: number) {
    const el = rail.current;
    if (!el) return;
    const edge = el.scrollWidth - el.clientWidth;
    const step =
      el.children[1].getBoundingClientRect().left -
      el.children[0].getBoundingClientRect().left;
    const target =
      dir > 0 && el.scrollLeft >= edge - 2
        ? 0
        : dir < 0 && el.scrollLeft < 2
          ? edge
          : el.scrollLeft + dir * step * Math.round(el.clientWidth / step);
    el.scrollTo({
      left: target,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  const first = area
    ? [area.city, ...area.nearby]
    : [
        "Charlotte",
        "Greensboro",
        "Winston-Salem",
        "Fort Mill",
        "Rock Hill",
        "Matthews",
      ];
  const ordered = [...new Set([...first, ...areas.map((a) => a.city)])]
    .map((city) => areas.find((a) => a.city === city))
    .filter((a) => !!a);
  const mode = brand ? "cities" : "brands";
  const kind = brand ? "service areas" : "brands";
  return (
    <section
      id={"local-" + mode}
      className={styles.band}
      aria-label={brand ? "Local service areas" : "Appliance brands"}
    >
      <div className="container-shell">
        <div className={styles.top}>
          <div>
            <p className={styles.tag}>
              <span aria-hidden>★ ★ ★</span>{" "}
              {brand ? "Service areas" : "Brands we service"}
            </p>
            <h2>
              {brand
                ? area
                  ? brand + " repair near " + area.city
                  : brand + " service areas in NC and SC"
                : "Appliance brands we repair in " + area?.city}
            </h2>
          </div>
          <Directory mode={mode} className={styles.all}>
            All {brand ? areas.length : brands.length} {kind}{" "}
            <ArrowRight size={16} />
          </Directory>
        </div>
        <div className={styles.row}>
          <button
            type="button"
            className={styles.arrow}
            aria-label={"Previous " + kind}
            onClick={() => slide(-1)}
          >
            <ChevronLeft size={19} />
          </button>
          <div className={styles.rail} key={area?.slug} ref={rail}>
            {brand
              ? ordered.map((a) => (
                  <Link
                    prefetch={false}
                    className={styles.tile}
                    data-current={a === area}
                    key={a.slug}
                    href={"/" + a.slug}
                  >
                    <MapPin size={20} />
                    <strong>{a.label}</strong>
                    <span>
                      {a === area ? "Back to city" : "Local service"}{" "}
                      <ArrowRight size={14} />
                    </span>
                  </Link>
                ))
              : brands.map((b) => (
                  <Link
                    prefetch={false}
                    className={styles.tile}
                    key={b.slug}
                    href={href("/brands/" + b.slug)}
                    aria-label={b.name + " repair in " + area?.label}
                  >
                    <Image
                      unoptimized
                      src={b.logo}
                      alt={b.name}
                      width={140}
                      height={54}
                    />
                    <span>
                      View repair <ArrowRight size={14} />
                    </span>
                  </Link>
                ))}
          </div>
          <button
            type="button"
            className={styles.arrow}
            aria-label={"Next " + kind}
            onClick={() => slide(1)}
          >
            <ChevronRight size={19} />
          </button>
        </div>
      </div>
    </section>
  );
}

export function RelatedBrandLink({
  slug,
  children,
  className,
}: {
  slug: string;
  children: ReactNode;
  className: string;
}) {
  const href = useBrandHref();
  return (
    <Link href={href("/brands/" + slug)} className={className} prefetch={false}>
      {children}
    </Link>
  );
}

export function useServiceHref() {
  const { area } = useLocalArea();
  return (url: string) => area ? url + "#area=" + area.slug : url;
}

export function LocalServiceLink({ slug, children, className }: {
  slug: string;
  children: ReactNode;
  className: string;
}) {
  const href = useServiceHref();
  return <Link href={href("/" + slug)} className={className} prefetch={false}>{children}</Link>;
}
