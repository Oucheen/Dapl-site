"use client";

import { useHomeArea } from "./home-area";
import { HomeMap, type HomeArea } from "./home-map";
import { TrackedAnchor } from "@/components/ui/tracked-anchor";
import Link from "next/link";
import { ChevronLeft, ChevronRight, MapPin, Pause, Play } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import styles from "./service-area-carousel.module.css";

type Area = { label: string; slug: string };
type SearchableArea = HomeArea;
type CarouselProps =
  | { nearby?: false; areas: SearchableArea[] }
  | { nearby: true; areas: Area[] };
const filters = [
  ["all", "All areas"],
  ["charlotte", "Greater Charlotte, NC"],
  ["sc", "South Carolina"],
  ["triad", "Piedmont Triad"],
];

export function ServiceAreaCarousel({ areas, nearby }: CarouselProps) {
  const { choose } = useHomeArea();
  const [region, setRegion] = useState("all");
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hover, setHover] = useState(false);
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [reduce, setReduce] = useState(false);
  const deck = useRef<HTMLDivElement>(null);
  const start = useRef(0);
  const swiped = useRef(false);
  const term = query.trim().toLowerCase();
  const matches = nearby
    ? areas
    : areas.filter(
        (a) =>
          (region === "all" || a.region === region) &&
          (a.label.toLowerCase().includes(term) ||
            a.zips.some((zip) => zip.startsWith(term))),
      );
  const count = matches.length;

  const active = nearby
    ? undefined
    : areas.find((a) => a.slug === matches[index]?.slug);


  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduce(media.matches);
    sync();
    media.addEventListener("change", sync);
    const observer = new IntersectionObserver(([entry]) =>
      setVisible(entry.isIntersecting),
    );
    observer.observe(deck.current!);
    return () => {
      observer.disconnect();
      media.removeEventListener("change", sync);
    };
  }, []);

  useEffect(() => {
    if (!visible || reduce || paused || hover || focused || term || count < 2)
      return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      setDirection(1);
      setIndex((i) => (i + 1) % count);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [visible, reduce, paused, hover, focused, term, count, region, index]);

  function move(delta: number) {
    if (count < 2) return;
    setDirection(delta);
    const next = (index + delta + count) % count;
    setIndex(next);
    if (!nearby) setPaused(true);
  }

  function filter(group: string, text: string) {
    setDirection(0);
    setIndex(0);

    setPaused(true);
    setRegion(group);
    setQuery(text);
    if (!nearby) {
      const term = text.trim().toLowerCase();
      const exact = areas.filter(a => a.city.toLowerCase() === term ||
        a.label.toLowerCase() === term || a.zips.includes(term));
      choose(exact.length === 1 ? exact[0].slug : "");
    }
  }

  return (
    <div
      className={styles.panel}
      data-nearby={nearby}
      data-home-map={!nearby || undefined}
      role="region"
      aria-label={nearby ? "Nearby service areas" : "Browse service areas"}
    >
      {!nearby && (
        <div className="home-region">
          <div className="home-region-body">
            <div>
              <p className="home-kicker">Service areas</p>
              <h2>Find appliance repair near you</h2>
              <p className="my-4 text-muted">
                Explore Greater Charlotte and the Piedmont Triad, including{" "}
                <Link
                  className="underline"
                  href="/appliance-repair-greensboro-nc"
                >
                  Greensboro
                </Link>{" "}
                and{" "}
                <Link
                  className="underline"
                  href="/appliance-repair-winston-salem-nc"
                >
                  Winston-Salem
                </Link>
                .
              </p>
              <label className="home-search">
                <MapPin size={18} />
                <input
                  id="home-area-query"
                  type="search"
                  aria-label="Search by city or ZIP code"
                  placeholder="Search by city or ZIP code"
                  value={query}
                  onChange={(e) => filter("all", e.target.value)}
                />
              </label>
              <div
                className="home-filters"
                role="group"
                aria-label="Filter by service region"
              >
                {filters.map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={region === key}
                    onClick={() => filter(key, "")}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {active ? (
                <>
                  <h3 aria-live="polite" className="text-xl font-bold">
                    {active.label}
                  </h3>
                  <p className="my-3 text-sm text-muted">
                    Availability depends on your address and route.
                  </p>
                  <div className="flex flex-wrap items-center gap-4">
                    <TrackedAnchor
                      href="#contact"
                      className="depth-btn depth-schedule"
                      gtmEvent={{
                        event: "schedule_click",
                        location: "homepage_coverage",
                      }}
                      onClick={() => {
                        choose(active.slug);
                        window.dispatchEvent(
                          new CustomEvent("dapl:home-area", {
                            detail: {
                              city: active.city,
                              state: active.state,
                              zip: active.zips.includes(term)
                                ? term
                                : active.zips.length === 1
                                  ? active.zips[0]
                                  : "",
                            },
                          }),
                        );
                      }}
                    >
                      Request service
                    </TrackedAnchor>
                    <Link
                      href={"/" + active.slug}
                      className="text-sm font-bold"
                    >
                      City page →
                    </Link>
                  </div>
                </>
              ) : (
                <p role="status">
                  No match.{" "}
                  <a href="tel:+19803936588" className="underline">
                    Call to confirm coverage
                  </a>
                </p>
              )}
            </div>
            {active && (
              <HomeMap
                areas={areas}
                active={active}
                onSelect={(area) => {
                  filter("all", "");

                  choose(area.slug);
                  setIndex(areas.indexOf(area));
                  setPaused(true);
                }}
              />
            )}
          </div>
        </div>
      )}
      <div className={styles.tools}>
        {!nearby && (
          <strong>
            {count} service {count === 1 ? "area" : "areas"} found
          </strong>
        )}
        {!reduce && !term && (
          <button
            type="button"
            className={styles.control}
            onClick={() => setPaused(!paused)}
            aria-label={paused ? "Play carousel" : "Pause carousel"}
          >
            {paused ? <Play size={15} /> : <Pause size={15} />}
          </button>
        )}
      </div>
      <span className="sr-only" role="status">
        {count} service areas found
      </span>
      <div
        className={styles.deck}
        ref={deck}
        onKeyDown={(e) => {
          if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
          e.preventDefault();
          if (e.target instanceof HTMLAnchorElement)
            deck.current?.querySelector("button")?.focus();
          move(e.key === "ArrowLeft" ? -1 : 1);
        }}
      >
        <button
          type="button"
          className={styles.control}
          disabled={count < 2}
          aria-label="Previous city"
          onClick={() => move(-1)}
        >
          <ChevronLeft size={20} />
        </button>
        <div
          className={styles.stage}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onPointerEnter={(e) => {
            if (e.pointerType === "mouse") setHover(true);
          }}
          onPointerLeave={() => setHover(false)}
          onPointerDown={(e) => {
            start.current = e.clientX;
            swiped.current = false;
          }}
          onPointerUp={(e) => {
            const distance = e.clientX - start.current;
            if (Math.abs(distance) > 35) {
              swiped.current = true;
              move(distance < 0 ? 1 : -1);
            }
          }}
          onClickCapture={(e) => {
            if (swiped.current && e.detail) e.preventDefault();
          }}
        >
          {!count && <p>No match. Try another city or ZIP code.</p>}
          {matches.map((area, i) => {
            // Wrap at the ends without duplicating links or sliding distant cards across the center.
            let offset = (i - index + count) % count;
            if (offset > Math.floor(count / 2)) offset -= count;
            const active = offset === 0;
            return (
              <Link
                key={area.slug}
                href={"/" + area.slug}
                prefetch={false}
                draggable={false}
                className={styles.card}
                data-active={active}
                data-distance={Math.min(3, Math.abs(offset))}
                style={{ "--slot": offset } as CSSProperties}
              >
                <span className={styles.badge} aria-hidden>
                  <MapPin size={20} fill="#326bb0" stroke="white" />
                </span>
                <strong>{area.label}</strong>
                <span>View local service　→</span>
              </Link>
            );
          })}
          {count > 0 && (
            <div
              key={matches[index].slug}
              aria-hidden
              className={styles.flight}
              data-moving={!!direction}
              style={{ "--direction": direction || 1 } as CSSProperties}
            >
              <svg
                className={styles.trail}
                viewBox="0 0 200 60"
                preserveAspectRatio="none"
              >
                <path
                  d="M0 55 Q95 -25 200 55"
                  fill="none"
                  stroke="#df283b"
                  strokeWidth="2.5"
                  pathLength="1"
                />
              </svg>
              <svg className={styles.pin} viewBox="0 0 48 58">
                <circle cx="24" cy="35" r="22" fill="#ff5260" opacity=".22" />
                <path
                  d="M24 43 Q7 27 7 19 A17 17 0 1 1 41 19 Q41 27 24 43Z"
                  fill="#d62435"
                  stroke="white"
                  strokeWidth="2"
                />
                <circle cx="24" cy="19" r="6" fill="white" />
              </svg>
            </div>
          )}
        </div>
        <button
          type="button"
          className={styles.control}
          disabled={count < 2}
          aria-label="Next city"
          onClick={() => move(1)}
        >
          <ChevronRight size={20} />
        </button>
      </div>
    </div>
  );
}
