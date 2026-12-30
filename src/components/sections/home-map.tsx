"use client";
import { useEffect, useRef, useState } from "react";
export type HomeArea = {
  city: string;
  state: string;
  point: number[];
  label: string;
  slug: string;
  region: string;
  zips: string[];
};

export function HomeMap({
  areas,
  active,
  onSelect,
}: {
  areas: HomeArea[];
  active: HomeArea;
  onSelect: (area: HomeArea) => void;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const triad = active.region === "triad";
  const region = triad ? "triad" : "charlotte";
  const [paths, setPaths] = useState<Record<string, Record<string, string>>>(
    {},
  );
  useEffect(() => {
    const node = ref.current;
    if (!node || paths[region]) return;
    const controller = new AbortController();
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        fetch("/maps/" + region + ".json", { signal: controller.signal })
          .then((r) => {
            if (!r.ok) throw Error("Map unavailable");
            return r.json();
          })
          .then((data) => setPaths((old) => ({ ...old, [region]: data })))
          .catch(() => {
            /* City links and ZIP search stay available offline. */
          });
      },
      { rootMargin: "450px" },
    );
    observer.observe(node);
    return () => {
      controller.abort();
      observer.disconnect();
    };
  }, [region, paths]);
  const hubs = triad
    ? [
        "Greensboro",
        "Winston-Salem",
        "High Point",
        "Salisbury",
        "Lexington",
        "Mocksville",
      ]
    : [
        "Charlotte",
        "Concord",
        "Gastonia",
        "Monroe",
        "Rock Hill",
        "Mooresville",
      ];
  const [x, y] = active.point;
  const others = areas.filter(
    (a) => a.slug !== active.slug && (a.region === "triad") === triad,
  );
  const labels = [active.point];
  return (
    <svg
      ref={ref}
      className="home-map"
      viewBox={triad ? "-15 200 1280 880" : "-495 760 1310 1020"}
      aria-label="Select a city on the service map"
    >
      {Object.entries(paths[region] || {}).map(([zip, d]) => (
        <path
          key={zip}
          d={d}
          fill={active.zips.includes(zip) ? "#2472b7" : "#95c8ef"}
          stroke="white"
          strokeWidth={3}
        >
          <desc>{zip}</desc>
        </path>
      ))}
      {others
        .filter((a) => hubs.includes(a.city))
        .slice(0, 5)
        .map(({ city, point: [u, v] }) => (
          <path
            key={active.city + city}
            className="home-route"
            pathLength={1}
            fill="none"
            stroke="#cf2431"
            strokeWidth="5"
            d={`M${x} ${y} Q${(x + u) / 2 + 40} ${(y + v) / 2 - 54} ${u} ${v}`}
          />
        ))}
      {[...others, active].map((a) => {
        const [u, v] = a.point;
        const current = a === active;
        const visible =
          current ||
          (hubs.includes(a.city) &&
            labels.every(
              ([xx, yy]) => Math.abs(v - yy) > 98 || Math.abs(u - xx) > 390,
            ));
        if (visible) labels.push(a.point);
        return (
          <g
            transform={`translate(${u} ${v})`}
            key={a.slug}
            role="button"
            tabIndex={0}
            aria-label={"Show " + a.label}
            aria-pressed={current}
            onClick={() => onSelect(a)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelect(a);
              }
            }}
          >
            <circle r="22" fill="transparent" />
            <circle
              r={current ? 23 : 12}
              fill={current ? "#cf2431" : "#0f2a56"}
              stroke="white"
              strokeWidth="6"
            />
            {visible && (
              <text y="-39" textAnchor="middle">
                {a.city}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
