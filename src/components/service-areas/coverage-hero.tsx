"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ArrowRight, MapPin, Layers, X, Maximize, ChevronLeft, ChevronRight, Plus, Minus, LocateFixed } from "lucide-react";
import { isTriadCity, triadZips } from "@/content/triad";
import { charlotteZips, poBoxZips } from "@/content/charlotte-zips";
import codes from "@/content/coverage.json";
import styles from "./coverage.module.css";

type Region = keyof typeof codes;
type Area = { city: string; label: string; slug: string };
type Point = [number, number];
type Geography = {
  states: string[];
  counties: string;
  points: Record<string, Point>;
};
type Zones = Record<string, string>;
const names = { triad: "Piedmont Triad", charlotte: "Greater Charlotte" };
const regions = Object.keys(names) as Region[];
const regionFor = (city: string): Region =>
  isTriadCity(city) ? "triad" : "charlotte";

export function CoverageList({ city }: { city: string }) {
  const region = regionFor(city);
  return (
    <details className="rounded-2xl border border-border bg-white p-5">
      <summary className="cursor-pointer font-bold text-primary">
        ZIP codes we serve in {region === "triad" && "the "}
        {names[region]} ({codes[region].length})
      </summary>
      <p className="mt-4 text-sm leading-6 text-muted">
        Map boundaries are approximate. Some ZIP codes have no separate map
        outline. Shared ZIPs may include more than one community. Call to
        confirm coverage for your address.
      </p>
      <p className="mt-3 text-sm leading-8 tabular-nums">
        {codes[region].join(", ")}
      </p>
    </details>
  );
}

type Selection = { selected: string; setSelected: (name: string) => void };

function Selector({ areas, city }: { areas: Area[]; city: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  return (
    <>
      <button
        className={styles.selector}
        onClick={() => dialog.current?.showModal()}
        aria-haspopup="dialog"
      >
        <Layers size={16} /> View all service areas
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={title}
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
        className="fixed inset-0 m-auto max-h-[85dvh] w-[min(92vw,640px)] rounded-3xl bg-white text-primary shadow-2xl backdrop:bg-primary/35 backdrop:backdrop-blur-sm"
      >
        <div className="p-6">
          <div className="flex items-center justify-between">
            <h2 id={title} className="text-2xl font-bold">
              Service areas
            </h2>
            <button
              aria-label="Close"
              className="grid size-11 place-items-center rounded-full bg-background"
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
          </div>
          {regions.map((r) => (
            <div key={r}>
              <h3 className="my-3 text-xs font-bold uppercase tracking-widest text-accent">
                {names[r]}
              </h3>
              <div className="grid sm:grid-cols-2">
                {areas
                  .filter((a) => regionFor(a.city) === r)
                  .map((a) => (
                    <Link
                      key={a.slug}
                      href={"/" + a.slug}
                      onClick={() => dialog.current?.close()}
                      aria-current={city === a.city ? "page" : undefined}
                      className="rounded-lg p-3 text-sm font-medium hover:bg-background aria-current:bg-primary aria-current:text-white"
                    >
                      {a.label}
                    </Link>
                  ))}
              </div>
            </div>
          ))}
        </div>
      </dialog>
    </>
  );
}

async function asset<T>(file: string, signal: AbortSignal): Promise<T> {
  const response = await fetch("/maps/" + file + ".json", { signal });
  if (!response.ok) throw Error(file);
  return response.json();
}

// Projected community centers outside the Census incorporated-place layer.
// https://en.wikipedia.org/wiki/Indian_Land,_South_Carolina
// https://en.wikipedia.org/wiki/Steele_Creek,_North_Carolina
const otherPoints: Record<string, Point> = {
  "Indian Land": [117, 1498],
  "Steele Creek": [18, 1366],
  // NC locality centers projected with the same scale as scripts/build-coverage.mjs.
  // Coordinates from the respective Wikipedia locality entries and GNIS 990591 (Mount Ulla).
  "Cleveland": [259, 767],
  "Woodleaf": [333, 731],
  "Colfax": [802, 388],
  "Linwood": [555, 749],
  "Pleasant Garden": [1010, 541],
  "Mount Ulla": [222, 842],
  "Spencer": [468, 801],
};
const defaults = { charlotte: "Charlotte", triad: "Greensboro" };
const origins: Record<Region, Point> = { triad: [38, 120], charlotte: [-460, 770] };
const featuredRoutes: Record<string, string[]> = {
  Charlotte: ["Concord", "Rock Hill", "Monroe", "Huntersville", "Gastonia"],
  Greensboro: ["Winston-Salem", "High Point", "Kernersville", "Pleasant Garden", "Thomasville"],
  "High Point": ["Greensboro", "Winston-Salem", "Lexington", "Thomasville", "Kernersville"],
  Concord: ["Charlotte", "Kannapolis", "Huntersville", "Midland", "Harrisburg"],
  "Winston-Salem": ["Greensboro", "Kernersville", "High Point", "Lexington", "Mocksville"],
};

// Prefer nearby towns, penalizing short, crowded spokes and duplicate bearings.
function routeTargets(city: string, local: Area[], points: Geography["points"]) {
  if (featuredRoutes[city]) return featuredRoutes[city];
  const [x, y] = points[city];
  const options = local.filter(a => a.city !== city).map(a => {
    const [u, v] = points[a.city];
    return { city: a.city, angle: Math.atan2(v-y, u-x), distance: Math.hypot(u-x, v-y) };
  });
  const picked: typeof options = [];
  function score(candidate: typeof options[number]) {
    return Math.abs(candidate.distance - 180) + picked.reduce((sum, other) =>
      sum + 190 * Math.max(0, Math.cos(other.angle - candidate.angle) - 0.45), 0);
  }
  while (picked.length < 5 && options.length) {
    options.sort((a, b) => score(a) - score(b));
    picked.push(options.shift()!);
  }
  return picked.map(a => a.city);
}

function rememberedCity(region: Region, areas: Area[]) {
  try {
    const saved = sessionStorage.getItem("dapl-map-" + region);
    if (saved && regionFor(saved) === region && areas.some(a => a.city === saved)) return saved;
  } catch { /* Storage can be disabled. */ }
  return defaults[region];
}

const cityZips: Record<string, string[]> = { ...triadZips, ...charlotteZips };
function zipSummary(city: string) {
  const list = cityZips[city].filter((zip) => !poBoxZips.includes(zip));
  return list.length > 8 ? list.length + " ZIP codes" : list.join(", ");
}

// Give the active city first choice of label position, then fit secondary labels.
function useMapLabels(ready: boolean, center: string) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = ref.current;
    if (!ready || !host) return;
    function arrange() {
      if (!host) return;
      const bounds = host.getBoundingClientRect();
      const mobile = window.matchMedia("(max-width: 960px)").matches;
      const pins = Array.from(
        host.querySelectorAll<HTMLElement>("[data-major]"),
      );
      pins.sort(
        (a, b) =>
          Number(b.dataset.major === "true") -
            Number(a.dataset.major === "true") ||
          Number(b.hasAttribute("data-center")) -
            Number(a.hasAttribute("data-center")),
      );
      const occupied = pins
        .filter((p) => p.offsetWidth)
        .map((p) => p.querySelector("i")!.getBoundingClientRect());
      host.querySelectorAll("button, select").forEach(control => occupied.push(control.getBoundingClientRect()));
      for (const pin of pins) {
        const tag = pin.querySelector("span");
        if (!tag || !pin.offsetWidth) continue;
        tag.style.visibility = pin.hasAttribute("data-center")
          ? "visible"
          : "hidden";
        const sides = ["above", "below", "right", "left"];
        if (mobile) sides.push("upLeft", "downLeft", "upRight", "downRight", "farAbove", "farBelow", "lowLeft");
        for (const pos of sides) {
          tag.dataset.side = pos;
          const box = tag.getBoundingClientRect();
          if (
            box.left < (mobile ? Math.max(3, bounds.left) : bounds.left) ||
            box.right > (mobile ? Math.min(innerWidth - 3, bounds.right) : bounds.right) ||
            box.top < bounds.top ||
            box.bottom > bounds.bottom
          )
            continue;
          if (
            occupied.some(
              (r) =>
                box.left < r.right + 5 &&
                box.right > r.left - 5 &&
                box.top < r.bottom + 5 &&
                box.bottom > r.top - 5,
            )
          )
            continue;
          tag.style.visibility = "visible";
          occupied.push(box);
          break;
        }
      }
    }
    arrange();
    const observer = new ResizeObserver(arrange);
    observer.observe(host);
    return () => observer.disconnect();
  }, [ready, center]);
  return ref;
}

const cityOrder = {
  charlotte: ["Charlotte", "Concord", "Huntersville", "Gastonia", "Rock Hill", "Monroe"],
  triad: ["Greensboro", "Winston-Salem", "High Point", "Lexington", "Salisbury"],
};

function CityStepper({ areas, region, active, choose }: {
  areas: Area[]; region: Region; active: string; choose: (name: string) => void;
}) {
  const order = cityOrder[region];
  const rank = (name: string) => order.includes(name) ? order.indexOf(name) : order.length;
  const cities = [...areas].sort((a, b) => rank(a.city) - rank(b.city) || a.city.localeCompare(b.city));
  const index = cities.findIndex(a => a.city === active);
  const start = useRef<number | null>(null);
  const swiped = useRef(false);
  const [backwards, setBackwards] = useState(false);
  if (index < 0) return null;
  function move(delta: number) {
    setBackwards(delta < 0);
    choose(cities[(index + delta + cities.length) % cities.length].city);
  }
  return (
    <div className={styles.stepper} data-backwards={backwards}
      onPointerDown={e => {
        start.current = e.clientX;
        swiped.current = false;
        if (e.pointerType === "touch") (e.target as Element).setPointerCapture(e.pointerId);
      }}
      onPointerCancel={() => { start.current = null; }}
      onPointerUp={e => {
        if (start.current !== null && Math.abs(start.current - e.clientX) > 32) {
          swiped.current = true;
          move(start.current > e.clientX ? 1 : -1);
        }
        start.current = null;
      }}
      onClickCapture={e => {
        if (swiped.current && e.detail) { e.preventDefault(); e.stopPropagation(); }
      }}
      onKeyDown={e => {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          move(e.key === "ArrowLeft" ? -1 : 1);
        }
      }}>
      <button type="button" aria-label="Previous city" onClick={() => move(-1)}><ChevronLeft size={19} /></button>
      <Link href={"/" + cities[index].slug} draggable={false} prefetch={false} aria-live="polite">
        <span key={active}>{cities[index].label}</span>
      </Link>
      <button type="button" aria-label="Next city" onClick={() => move(1)}><ChevronRight size={19} /></button>
    </div>
  );
}

function MapLayer({
  region,
  city,
  center,
  onExplore,
  areas,
  zip,
  selected,
  setSelected,
  expanded = false,
}: {
  region: Region;
  city: string;
  center: string;
  onExplore: (region: Region) => void;
  areas: Area[];
  zip?: string;
  expanded?: boolean;
} & Selection) {
  const [map, setMap] = useState<{ geo: Geography; zones: Record<Region, Zones> } | "error">();
  const [preview, setPreview] = useState("");
  const place = preview || selected;
  const [hover, setHover] = useState("");
  const [zoom, setZoom] = useState(1);
  const viewport = useRef<HTMLDivElement>(null);
  const pinch = useRef(0);
  useEffect(() => {
    const el = viewport.current;
    if (!expanded || !el) return;
    const pin = el.querySelector<HTMLElement>("[data-center]");
    if (pin) {
      const bounds = el.getBoundingClientRect();
      const point = pin.getBoundingClientRect();
      el.scrollBy(point.x + point.width / 2 - bounds.x - bounds.width / 2,
        point.y + point.height / 2 - bounds.y - bounds.height / 2);
    }
  }, [expanded, zoom, center, map]);
  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      asset<Geography>("carolinas", controller.signal),
      asset<Zones>("charlotte", controller.signal),
      asset<Zones>("triad", controller.signal),
    ])
      .then(([geo, charlotte, triad]) => setMap({ geo, zones: { charlotte, triad } }))
      .catch(() => {
        if (!controller.signal.aborted) setMap("error");
      });
    return () => controller.abort();
  }, []);
  const canvas = useMapLabels(!!map && map !== "error", center);
  const world = useRef<SVGGElement>(null);
  const previous = useRef(region);
  const [left, top] = origins[region];
  useEffect(() => {
    const from = previous.current;
    previous.current = region;
    if (from === region || !world.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const [u, v] = origins[from];
    const camera = (x: number, y: number, zoom: number) =>
      `translate(${600 - (x + 600) * zoom}px, ${500 - (y + 500) * zoom}px) scale(${zoom})`;
    const pan = world.current.animate([
      { transform: camera(u, v, 1) },
      { transform: camera((u + left) / 2, (v + top) / 2, 0.62) },
      { transform: camera(left, top, 1) },
    ], { duration: 1450, easing: "ease-in-out" });
    const fadeIn = canvas.current
      ? Array.from(canvas.current.querySelectorAll("[data-major], [data-routes]")).map(el =>
          el.animate([{ opacity: 0 }, { opacity: 1 }], { delay: 1100, duration: 350, fill: "backwards" }))
      : [];
    world.current.querySelectorAll("path[pathLength]").forEach(path => {
      path.getAnimations().forEach(animation => { animation.currentTime = -1100; });
    });
    return () => {
      pan.cancel();
      fadeIn.forEach(animation => animation.cancel());
    };
  }, [region, left, top, canvas]);
  useEffect(() => {
    try {
      sessionStorage.setItem("dapl-map-" + regionFor(city), city);
    } catch { /* Keep navigation usable without storage. */ }
  }, [city]);
  if (!map) return null;
  if (map === "error")
    return (
      <p className="m-auto text-sm">
        Map unavailable. Check your ZIP or browse service areas.
      </p>
    );
  const { geo } = map;
  const zones = map.zones[region];
  const other = region === "triad" ? "charlotte" : "triad";
  const points = { ...geo.points, ...otherPoints };

  const local = areas.filter(
    (a) => regionFor(a.city) === region && points[a.city],
  );
  const active = center;
  function choose(name: string) {
    setHover("");
    setPreview("");
    setSelected(name);
  }
  const targets = routeTargets(active, local, points);
  const [x, y] = points[active];
  const exploreButton = (
    <button type="button" className={styles.explore} data-target={other}
      onClick={() => { setZoom(1); setPreview(""); setHover(""); onExplore(other); }}>
      <ArrowRight size={18} aria-hidden />
      <span><small>Explore region</small>{names[other]}</span>
    </button>
  );
  const label =
    hover ||
    (place && place + " · " + zipSummary(place)) ||
    (zip
      ? "ZIP " + zip + (zones[zip] ? "" : " · No separate map boundary")
      : "");
  return (
    <>
    <div ref={viewport} className={styles.viewport} data-region={region}
      onTouchStart={e => {
        if (!expanded || e.touches.length !== 2) return;
        const [a, b] = Array.from(e.touches);
        pinch.current = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / zoom;
      }}
      onTouchMove={e => {
        if (!expanded || e.touches.length !== 2 || !pinch.current) return;
        const [a, b] = Array.from(e.touches);
        setZoom(Math.min(4, Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / pinch.current)));
      }}>
    <div
      ref={canvas}
      style={expanded ? { width: zoom * (region === "charlotte" ? 139 : 100) + "%" } : undefined}
      className={styles.canvas}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          setSelected("");
          setPreview("");
        }
      }}
    >
      <svg
        className={styles.geometry}
        viewBox="0 0 1200 1000"
        role="img"
        aria-label={
          names[region] + " approximate ZIP coverage. Full list below."
        }
      >
        <g ref={world} transform={`translate(${-left} ${-top})`}>
          <g
            fill="#87b5df"
            fillOpacity=".13"
            stroke="#527fae"
            strokeWidth="2"
            strokeOpacity=".48"
          >
            {geo.states.map((d, i) => (
              <path key={i} d={d} />
            ))}
            <path
              d={geo.counties}
              strokeWidth="1.3"
              strokeOpacity=".22"
              fill="none"
            />
          </g>
          <g opacity=".25" pointerEvents="none">
            {Object.entries(map.zones[other]).map(([code, path]) => (
              <path key={code} className={styles.zone} d={path} fillRule="evenodd" />
            ))}
          </g>
          {Object.entries(zones).map(([z, d]) => (
            <path
              className={styles.zone}
              key={z}
              d={d}
              fillRule="evenodd"
              data-selected={!place && z === zip}
              data-place={cityZips[place || (!zip && active) || ""]?.includes(z)}
              onPointerEnter={() => setHover("ZIP " + z)}
              onPointerLeave={() => setHover("")}
              onClick={() => {
                setSelected("");
                setHover("ZIP " + z);
              }}
            />
          ))}
          <g key={active} data-routes="" pointerEvents="none" fill="none" strokeLinecap="round">
            {targets.map((target, i) => {
              const [u, v] = points[target];
              const d = [
                "M",
                x,
                y,
                "Q",
                (x + u) / 2 + (v - y) * 0.16,
                (y + v) / 2 - (u - x) * 0.16,
                u,
                v,
              ].join(" ");
              return (
                <g key={target}>
                  <path
                    d={d}
                    stroke="white"
                    className={styles.route}
                    pathLength="1"
                    strokeOpacity=".85"
                    strokeWidth="8"
                  />
                  <path
                    d={d}
                    className={styles.route}
                    pathLength="1"
                    stroke={i === 0 ? "#cf2431" : "#177dcc"}
                    strokeWidth="3"
                  />
                </g>
              );
            })}
          </g>
        </g>
      </svg>
      {!expanded && exploreButton}
      {local.map((a) => {
        const [u, v] = points[a.city];
        const current = a.city === active;

        const show = current || targets.includes(a.city);
        const info = a.label + " · " + zipSummary(a.city);
        const named =
          region === "triad" ||
          [
            "Gastonia",
            "Mooresville",
            "Kannapolis",
            "Pineville",
            "Midland",
            "Belmont",
            "Mount Holly",
            "China Grove",
          ].includes(a.city);
        return (
          <Link
            key={active + a.slug}
            href={"/" + a.slug}
            aria-label={info}
            onClick={e => {
              if (window.matchMedia("(max-width: 960px)").matches && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
                e.preventDefault();
                choose(a.city);
              }
            }}
            aria-current={a.city === city ? "page" : undefined}
            data-center={current || undefined}
            onFocus={() => setPreview(a.city)}
            onBlur={() => {
              setPreview("");
              setHover("");
            }}
            onPointerEnter={() => setPreview(a.city)}
            onPointerLeave={() => {
              setPreview("");
              setHover("");
            }}
            className={named && !show ? styles.place : styles.marker}
            data-highlight={place === a.city}
            data-major={show}
            style={{ left: (u - left) / 12 + "%", top: (v - top) / 10 + "%" }}
          >
            <i />
            {(show || named) && <span>{a.city}</span>}
          </Link>
        );
      })}
      <select
        className={styles.towns}
        value={selected}
        aria-label={"Highlight a city in " + names[region]}
        onChange={(e) => {
          setHover("");
          setSelected(e.target.value);
        }}
      >
        <option value="">
          All {region === "triad" ? "Triad" : "Charlotte"} ZIPs
        </option>
        {local
          .map((area) => area.city)
          .sort()
          .map((name) => (
            <option key={name}>{name}</option>
          ))}
      </select>
      {label && (
        <div className={styles.hint} data-city={!!place && !hover} role="status">
          {label}
        </div>
      )}
    </div>
    </div>
    {expanded && exploreButton}
    {expanded && <div className={styles.zoom}>
        <button type="button" aria-label="Zoom in" onClick={() => setZoom(Math.min(4, zoom * 1.4))}><Plus /></button>
        <button type="button" aria-label="Zoom out" onClick={() => setZoom(Math.max(1, zoom / 1.4))}><Minus /></button>
        <button type="button" aria-label="Reset zoom" onClick={() => setZoom(1)}><LocateFixed /></button>
      </div>}
    <CityStepper areas={local} region={region} active={active} choose={choose} />
    </>
  );
}

export function CoverageHero({
  city,
  areas,
  children,
}: {
  city: string;
  areas: Area[];
  children: ReactNode;
}) {
  const [result, setResult] = useState("");
  const postalOnly = poBoxZips.includes(result);
  const match = !postalOnly
    ? regions.find((r) => codes[r].includes(result))
    : undefined;
  const [selected, selectPlace] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 961px)");
    const close = () => { if (desktop.matches) dialog.current?.close(); };
    desktop.addEventListener("change", close);
    return () => desktop.removeEventListener("change", close);
  }, []);
  function setSelected(name: string) {
    if (name) {
      setResult("");
      if (input.current) input.current.value = "";
    }
    selectPlace(name);
  }
  const [exploring, setExploring] = useState<string | null>(null);
  const region = match ?? regionFor(exploring ?? city);
  const center = selected || (match && areas.find(a =>
    regionFor(a.city) === match && cityZips[a.city]?.includes(result)
  )?.city) || exploring || city;
  function explore(next: Region) {
    setResult("");
    selectPlace("");
    if (input.current) input.current.value = "";
    setExploring(next === regionFor(city) ? null : rememberedCity(next, areas));
  }
  return (
    <section className={styles.hero}>
      <div className={styles.copy}>
        {children}
        <form
          className="mt-7 max-w-md"
          onSubmit={(e) => {
            e.preventDefault();
            const value = String(
              new FormData(e.currentTarget).get("zip"),
            ).trim();
            selectPlace("");
            const postal = value.slice(0, 5);
            const found = /^\d{5}(-\d{4})?$/.test(value) && !poBoxZips.includes(postal)
              ? regions.find(r => codes[r].includes(postal)) : undefined;
            if (found) setExploring(found === regionFor(city) ? null : rememberedCity(found, areas));
            setResult(
              /^\d{5}(-\d{4})?$/.test(value) ? value.slice(0, 5) : "invalid",
            );
          }}
        >
          <label
            htmlFor="coverage-zip"
            className="text-sm font-bold text-primary"
          >
            Do we service your area?
          </label>
          <div className={styles.search}>
            <MapPin size={18} aria-hidden />
            <input
              ref={input}
              id="coverage-zip"
              name="zip"
              inputMode="numeric"
              autoComplete="postal-code"
              placeholder="Enter your ZIP code"
              className="min-w-0 flex-1 text-base"
              onChange={() => setResult("")}
              aria-invalid={result === "invalid"}
              aria-describedby="coverage-status"
            />
            <button className="depth-btn depth-call depth-header">
              Check coverage <ArrowRight size={18} aria-hidden="true" />
            </button>
          </div>
          <div
            id="coverage-status"
            role="status"
            className="mt-2 text-sm leading-6 text-primary"
          >
            {result &&
              (match ? (
                <>
                  <strong>Good news! We service your ZIP code.</strong> {result}{" "}
                  · {names[region]}.{" "}
                  <a className="font-bold underline" href="#contact">
                    Schedule a visit
                  </a>{" "}
                  to confirm appointment availability.
                </>
              ) : postalOnly ? (
                "This ZIP is for PO boxes. Enter the ZIP of the street address where the appliance is installed."
              ) : result === "invalid" ? (
                "Please enter a valid ZIP code."
              ) : (
                <>
                  Your ZIP code is outside our listed coverage.{" "}
                  <a className="font-bold underline" href="tel:+19803936588">
                    Call us
                  </a>{" "}
                  to confirm whether we can help with your address.
                </>
              ))}
          </div>
        </form>
      </div>
      <div className={styles.map}>
        <MapLayer {...{ center, selected, setSelected, region, city, areas }} onExplore={explore} zip={match ? result : undefined} />
        <button type="button" className={styles.expand} aria-label="Expand map"
          onClick={() => { setExpanded(true); dialog.current?.showModal(); }}>
          <Maximize size={19} />
        </button>
        <dialog ref={dialog} className={styles.fullMap} aria-label="Service area map" onClose={() => setExpanded(false)}>
          <button type="button" className={styles.expand} aria-label="Close map" onClick={() => dialog.current?.close()}><X /></button>
          {expanded && <MapLayer expanded {...{ center, selected, setSelected, region, city, areas }}
            onExplore={explore} zip={match ? result : undefined} />}
          {expanded && <Selector areas={areas} city={city} />}
        </dialog>
        <div className={styles.legend}>
          {names[region]} · {codes[region].length} ZIP codes
        </div>
        <Selector areas={areas} city={city} />
      </div>
    </section>
  );
}
