"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  ChevronLeft,
  ChevronRight,
  CalendarCheck,
  Phone,
  Plus,
  Check,
  Refrigerator,
  Wind,
  WashingMachine,
  Utensils,
  Heater,
  Snowflake,
  Wine,
  Flame,
  MapPin,
} from "lucide-react";
import { TrackedAnchor } from "@/components/ui/tracked-anchor";
import { BookOnlineButton } from "@/components/ui/book-online-button";
import { Directory, useLocalArea } from "../sections/local-navigation";
import { forAppliance, special } from "./brand-questions";
import styles from "./brand-studio.module.css";

type Product = { type: string; file: string };
type Props = {
  name: string;
  slug: string;
  products: Product[];
  accent: string;
};

const icons: Record<string, typeof Wind> = {
  Refrigerator,
  Washer: WashingMachine,
  Dryer: Wind,
  Dishwasher: Utensils,
  Oven: Heater,
  Cooktop: Flame,
  Freezer: Snowflake,
  "Wine Cooler": Wine,
  "Ice Machine": Snowflake,
};

const positions = [0, 1, 2, 1, 2, 0, 1, 2, 0];

export function BrandStudio({ name, slug, products, accent }: Props) {
  const { area, areas, select } = useLocalArea();
  const [zip, setZip] = useState("");
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState(-1);
  const [answer, setAnswer] = useState("");
  const [expanded, setExpanded] = useState(false);
  const controls = useRef<HTMLDivElement>(null);
  const hero = useRef<HTMLElement>(null);
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        entry.target.toggleAttribute(
          "data-repair-visible",
          entry.isIntersecting,
        );
      }
    });
    const contact = document.getElementById("contact");
    if (hero.current) observer.observe(hero.current);
    if (contact) observer.observe(contact);
    return () => {
      observer.disconnect();
      contact?.removeAttribute("data-repair-visible");
    };
  }, []);
  const { type, file } = products[index];
  const city = area?.city;
  const matches = areas.filter((a) => a.zips.includes(zip));
  const covered = matches.length > 0;
  const questions = forAppliance(name, type);
  const labels = [...questions.map((q) => q[0]), ...special];
  const question = questions[selected];
  const problem = labels[selected] || "";
  const event = {
    brand: name,
    location: slug,
    appliance: type,
    region: city ?? "All service areas",
  };
  const ambiguous = matches.length > 1 && !matches.some((a) => a.city === city);
  const complete = !problem || answer.trim() !== "" || problem === "Not sure";
  function choose(i: number) {
    setSelected(i);
    setAnswer("");
    if (i >= 0)
      requestAnimationFrame(() => {
        const panel = controls.current;
        panel?.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
        if (panel && panel.getBoundingClientRect().bottom > window.innerHeight)
          panel.scrollIntoView({
            block: "nearest",
            behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
              ? "instant"
              : "smooth",
          });
      });
  }
  const count = products.length;
  const carousel = count > 3;
  const [direction, setDirection] = useState(1);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const wrap = (n: number) => (n + count) % count;
  const visible = carousel
    ? [wrap(index - 1), index, wrap(index + 1)]
    : products.map((_, i) => i);
  function move(delta: number) {
    if (!delta) return;
    setDirection(Math.sign(delta));
    setIndex((current) => wrap(current + delta));
    setExpanded(false);
    choose(-1);
  }
  const swipe = carousel
    ? {
        onTouchStart(e: React.TouchEvent) {
          const finger = e.touches[0];
          touch.current =
            e.touches.length === 1
              ? { x: finger.clientX, y: finger.clientY }
              : null;
        },
        onTouchEnd(e: React.TouchEvent) {
          const start = touch.current;
          touch.current = null;
          if (!start) return;
          const finger = e.changedTouches[0];
          const dx = start.x - finger.clientX;
          if (
            Math.abs(dx) > 45 &&
            Math.abs(dx) > 1.6 * Math.abs(start.y - finger.clientY)
          )
            move(Math.sign(dx));
        },
        onTouchCancel() {
          touch.current = null;
        },
      }
    : {};
  function prepare() {
    window.dispatchEvent(
      new CustomEvent("dapl:brand-request", {
        detail: {
          source: slug + "-page",
          brand: name,
          type,
          problem,
          answer: answer.trim(),
          city: ambiguous ? "" : (area?.city ?? ""),
          state: covered ? matches[0].state : (area?.state ?? ""),
          zip: covered ? zip : area?.zips.length === 1 ? area.zips[0] : "",
        },
      }),
    );
  }
  function checkZip(value: string) {
    setZip(value);
    if (value.length !== 5) return;
    const choices = areas.filter((a) => a.zips.includes(value));
    if (choices.length === 1) select(choices[0]);
  }

  return (
    <section
      ref={hero}
      className={styles.hero}
      style={
        { "--accent-color": accent, "--slide": direction } as CSSProperties
      }
    >
      <div className={`container-shell ${styles.inner}`}>
        <div className={styles.copy}>
          <div className={styles.kicker}>
            {area ? (
              <a href={"/" + area.slug}>← Back to {area.city}</a>
            ) : (
              "Independent appliance service"
            )}
          </div>
          <h1>
            <span>{name}</span> Appliance Repair{" "}
            {area ? (
              <>
                in <em>{area.label}</em>
              </>
            ) : (
              <>
                in <em>NC &amp; SC</em>
              </>
            )}
          </h1>
          <div className={styles.pickers}>
            <Directory
              mode="change"
              className={styles.location}
              onSelect={() => setZip("")}
            >
              <MapPin size={15} />
              {area ? area.region + " · " + area.city : "Choose your city"} ⌄
            </Directory>
            <Directory mode="brands" className={styles.switchBrand}>
              Change brand
            </Directory>
          </div>
          {!area && (
            <p className={styles.regions}>
              Serving Charlotte, Greensboro, Winston-Salem and nearby
              communities in North and South Carolina.
            </p>
          )}
          {!problem && (
            <p className={styles.description}>
              Select a symptom to include it in your {name} repair request.
            </p>
          )}
          {count > 1 && (
            <div
              role="group"
              aria-label="Choose appliance"
              className={styles.types}
              data-carousel={carousel}
              {...swipe}
              onKeyDown={(e) => {
                if (!carousel || !["ArrowLeft", "ArrowRight"].includes(e.key))
                  return;
                e.preventDefault();
                move(e.key === "ArrowRight" ? 1 : -1);
              }}
            >
              {carousel && (
                <button
                  type="button"
                  className={styles.arrow}
                  aria-label="Previous appliance"
                  onClick={() => move(-1)}
                >
                  <ChevronLeft size={19} />
                </button>
              )}
              <div className={styles.rail}>
                {visible.map((i, slot) => {
                  const item = products[i];
                  const Icon = icons[item.type];
                  return (
                    <button
                      type="button"
                      key={slot}
                      aria-pressed={index === i}
                      onClick={(e) => {
                        if (carousel)
                          e.currentTarget.parentElement
                            ?.querySelector<HTMLElement>("[aria-pressed=true]")
                            ?.focus({ preventScroll: true });
                        move(carousel ? slot - 1 : i - index);
                      }}
                    >
                      <span key={item.file}>
                        <Icon size={16} />
                        {item.type}
                      </span>
                    </button>
                  );
                })}
              </div>
              {carousel && (
                <>
                  <button
                    type="button"
                    className={styles.arrow}
                    aria-label="Next appliance"
                    onClick={() => move(1)}
                  >
                    <ChevronRight size={19} />
                  </button>
                  <small aria-live="polite" aria-atomic="true">
                    <span className="sr-only">{type}, </span>
                    {index + 1} / {count}
                  </small>
                </>
              )}
            </div>
          )}
        </div>
        <div
          className={styles.art}
          data-cooktop={type === "Cooktop"}
          {...swipe}
        >
          <div className={styles.grid} />
          <div
            aria-hidden="true"
            className={styles.logo}
            style={{ fontSize: Math.min(18, 133 / name.length) + "cqw" }}
          >
            {name}
          </div>
          <div className={styles.scene} key={file}>
            <Image
              alt={`${name} ${type.toLowerCase()} illustration`}
              src={`/brand-studio/${file}.webp`}
              width={720}
              height={800}
              unoptimized
              loading="eager"
              className={styles.product}
            />
            <div role="group" aria-label={type + " symptoms"}>
              {(selected >= 3 ? [selected] : [0, 1, 2]).map((i) => (
                <button
                  key={i}
                  type="button"
                  className={styles.pin}
                  data-point={positions[i] ?? 1}
                  aria-pressed={selected === i}
                  onClick={() => choose(selected === i ? -1 : i)}
                >
                  {selected === i ? <Check size={16} /> : <Plus size={16} />}
                  <span>{labels[i]}</span>
                </button>
              ))}
            </div>
          </div>
          <small>
            {name} {type.toLowerCase()} · AI illustration
          </small>
        </div>
        <div ref={controls} className={styles.controls}>
          {!problem ? (
            <>
              <h2 className={styles.prompt}>What’s happening?</h2>
              <div key={type} className={styles.primaryIssues}>
                {labels.slice(0, 3).map((label, i) => (
                  <button type="button" key={label} onClick={() => choose(i)}>
                    {label}
                  </button>
                ))}
                <button
                  type="button"
                  aria-expanded={expanded}
                  aria-controls="more-issues"
                  onClick={() => setExpanded(!expanded)}
                >
                  <Plus size={15} />
                  {expanded ? "Fewer issues" : "More issues"}
                </button>
              </div>
              <div id="more-issues" className={styles.drawer} inert={!expanded}>
                <div>
                  <div className={styles.options}>
                    {labels.slice(3).map((label, i) => (
                      <button
                        type="button"
                        key={label}
                        onClick={() => choose(i + 3)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className={styles.assistant} key={problem}>
              <div className={styles.head}>
                <b>Repair assistant</b>
                <button
                  type="button"
                  onClick={() => {
                    setExpanded(selected >= 3);
                    choose(-1);
                  }}
                >
                  Change issue
                </button>
              </div>
              <h2 tabIndex={-1}>
                {type} · {problem}
              </h2>
              {question ? (
                <>
                  <p>{question[1]}</p>
                  <div
                    className={styles.options}
                    role="group"
                    aria-label={question[1]}
                  >
                    {[...question.slice(2, 5), "Not sure"].map((option) => (
                      <button
                        type="button"
                        key={option}
                        aria-pressed={answer === option}
                        onClick={() => setAnswer(option)}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                  <details>
                    <summary>What will the technician check?</summary>
                    <p>{question[5]}. Diagnosis requires an inspection.</p>
                  </details>
                </>
              ) : (
                <label>
                  {problem === "Error code"
                    ? "Enter the code as shown on the display"
                    : problem === "Not sure"
                      ? "Anything you noticed? (optional)"
                      : "Describe the problem"}
                  <textarea
                    rows={2}
                    maxLength={problem === "Error code" ? 40 : 480}
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                  />
                </label>
              )}
              <p aria-live="polite">
                {complete
                  ? "Schedule this repair to review your details in the form below."
                  : "Add an answer to continue with this repair."}
              </p>
            </div>
          )}
          <div className={styles.actions}>
            {complete ? (
              <TrackedAnchor
                href="#contact"
                onClick={prepare}
                gtmEvent={{ event: "schedule_click", ...event }}
                className="depth-btn depth-schedule"
              >
                <CalendarCheck size={18} aria-hidden />
                {problem ? "Schedule this repair" : "Schedule repair"}
              </TrackedAnchor>
            ) : (
              <button
                type="button"
                disabled
                className="depth-btn depth-schedule opacity-60"
              >
                Schedule this repair
              </button>
            )}
            <BookOnlineButton
              location={slug}
              gtmEvent={event}
              className="depth-btn depth-book"
            />
            <TrackedAnchor
              href="tel:+19803936588"
              gtmEvent={{
                event: "phone_click",
                ...event,
                link_type: "brand_hero",
              }}
              className="depth-btn depth-call"
            >
              <Phone size={18} aria-hidden />
              Call +1 (980) 393-6588
            </TrackedAnchor>
          </div>
          <div className={styles.zip}>
            <MapPin size={16} />
            <input
              aria-label="Check service ZIP code"
              placeholder="Check ZIP"
              inputMode="numeric"
              maxLength={5}
              value={zip}
              onChange={(e) => checkZip(e.target.value.replace(/\D/g, ""))}
            />
            <div aria-live="polite">
              {zip.length === 5 ? (
                covered ? (
                  ambiguous ? (
                    <Directory
                      mode="change"
                      className={styles.switchBrand}
                      zip={zip}
                    >
                      Choose your city for this ZIP →
                    </Directory>
                  ) : (
                    "ZIP covered · Confirm your address"
                  )
                ) : (
                  "Call to confirm coverage"
                )
              ) : (
                <button
                  type="button"
                  className={styles.switchBrand}
                  onClick={() =>
                    document
                      .getElementById("local-cities")
                      ?.scrollIntoView({
                        behavior: matchMedia("(prefers-reduced-motion: reduce)")
                          .matches
                          ? "instant"
                          : "smooth",
                      })
                  }
                >
                  View nearby service areas →
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
