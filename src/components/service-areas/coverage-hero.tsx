"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, MapPin, Layers, X } from "lucide-react";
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
        aria-labelledby="coverage-title"
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
        className="fixed inset-0 m-auto max-h-[85dvh] w-[min(92vw,640px)] rounded-3xl bg-white text-primary shadow-2xl backdrop:bg-primary/35 backdrop:backdrop-blur-sm"
      >
        <div className="p-6">
          <div className="flex items-center justify-between">
            <h2 id="coverage-title" className="text-2xl font-bold">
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
const anchors = {
  triad: ["Winston-Salem", "Greensboro"],
  charlotte: ["Charlotte", "Concord", "Rock Hill", "Monroe", "Huntersville"],
};

const cityZips: Record<string, string[]> = { ...triadZips, ...charlotteZips };
function zipSummary(city: string) {
  const list = cityZips[city].filter((zip) => !poBoxZips.includes(zip));
  return list.length > 8 ? list.length + " ZIP codes" : list.join(", ");
}

// Give the active city first choice of label position, then fit secondary labels.
function useMapLabels(ready: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = ref.current;
    if (!ready || !host) return;
    function arrange() {
      if (!host) return;
      const bounds = host.getBoundingClientRect();
      const pins = Array.from(
        host.querySelectorAll<HTMLElement>("[data-major]"),
      );
      pins.sort(
        (a, b) =>
          Number(b.dataset.major === "true") -
            Number(a.dataset.major === "true") ||
          Number(b.hasAttribute("aria-current")) -
            Number(a.hasAttribute("aria-current")),
      );
      const occupied = pins
        .filter((p) => p.offsetWidth)
        .map((p) => p.querySelector("i")!.getBoundingClientRect());
      for (const pin of pins) {
        const tag = pin.querySelector("span");
        if (!tag || !pin.offsetWidth) continue;
        tag.style.visibility = pin.hasAttribute("aria-current")
          ? "visible"
          : "hidden";
        for (const pos of ["above", "below", "right", "left"]) {
          tag.dataset.side = pos;
          const box = tag.getBoundingClientRect();
          if (
            box.left < bounds.left ||
            box.right > bounds.right ||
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
  }, [ready]);
  return ref;
}

function MapLayer({
  region,
  city,
  areas,
  zip,
  selected,
  setSelected,
}: {
  region: Region;
  city: string;
  areas: Area[];
  zip?: string;
} & Selection) {
  const [map, setMap] = useState<{ geo: Geography; zones: Zones } | "error">();
  const [preview, setPreview] = useState("");
  const place = preview || selected;
  const [hover, setHover] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      asset<Geography>("carolinas", controller.signal),
      asset<Zones>(region, controller.signal),
    ])
      .then(([geo, zones]) => setMap({ geo, zones }))
      .catch(() => {
        if (!controller.signal.aborted) setMap("error");
      });
    return () => controller.abort();
  }, [region]);
  const canvas = useMapLabels(!!map && map !== "error");
  if (!map) return null;
  if (map === "error")
    return (
      <p className="m-auto text-sm">
        Map unavailable. Check your ZIP or browse service areas.
      </p>
    );
  const { geo, zones } = map;
  const points = { ...geo.points, ...otherPoints };
  const [left, top] = region === "triad" ? [38, 120] : [-460, 770];
  const local = areas.filter(
    (a) => regionFor(a.city) === region && points[a.city],
  );
  const active = local.find((a) => a.city === city)?.city;
  const hubs = anchors[region];
  const route = [...new Set([active, ...hubs])].filter((s): s is string => !!s);
  const [x, y] = points[route[0]];
  const label =
    hover ||
    (place && place + " · " + zipSummary(place)) ||
    (zip
      ? "ZIP " + zip + (zones[zip] ? "" : " · No separate map boundary")
      : "");
  return (
    <div
      ref={canvas}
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
        viewBox={[left, top, 1200, 1000].join(" ")}
        role="img"
        aria-label={
          names[region] + " approximate ZIP coverage. Full list below."
        }
      >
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
        <g pointerEvents="none" fill="none" strokeLinecap="round">
          {route.slice(1).map((target, i) => {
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
                  strokeOpacity=".85"
                  strokeWidth="8"
                />
                <path
                  d={d}
                  className={styles.route}
                  pathLength="1"
                  stroke={i === 0 && active ? "#cf2431" : "#177dcc"}
                  strokeWidth="3"
                />
              </g>
            );
          })}
        </g>
      </svg>
      {local.map((a) => {
        const [u, v] = points[a.city];
        const current = a.city === active;

        const show = current || hubs.includes(a.city);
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
            key={a.slug}
            href={"/" + a.slug}
            aria-label={info}
            aria-current={current ? "page" : undefined}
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
        <div className={styles.hint} role="status">
          {label}
        </div>
      )}
    </div>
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
  function setSelected(name: string) {
    if (name) {
      setResult("");
      if (input.current) input.current.value = "";
    }
    selectPlace(name);
  }
  const region = selected ? regionFor(selected) : (match ?? regionFor(city));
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
        <MapLayer
          key={region + result}
          selected={selected}
          setSelected={setSelected}
          region={region}
          city={city}
          areas={areas}
          zip={match ? result : undefined}
        />
        <div className={styles.legend}>
          {names[region]} · {codes[region].length} ZIP codes
        </div>
        <Selector areas={areas} city={city} />
      </div>
    </section>
  );
}
