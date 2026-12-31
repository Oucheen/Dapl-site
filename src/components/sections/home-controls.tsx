"use client";
import { HomeMap, type HomeArea } from "./home-map";
import { useEffect, useRef, useState } from "react";
import { TrackedAnchor } from "@/components/ui/tracked-anchor";

export function ZipSearch({ areas }: { areas: HomeArea[] }) {
  const [zip, setZip] = useState("");
  const [city, setCity] = useState("");
  const [town, setTown] = useState<HomeArea>();
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const complete = zip.length === 5;
  const matches = areas.filter(a => a.zips.includes(zip));
  const active = matches.length === 1 ? matches[0] : matches.find(a => a.slug === city);

  function change(value: string, selected?: HomeArea) {
    setZip(value.replace(/\D/g, "").slice(0, 5));
    setCity(selected?.slug ?? "");
    setTown(undefined);
  }

  useEffect(() => {
    if (!complete) return;
    const timer = setTimeout(() => {
      if (window.matchMedia("(pointer: coarse)").matches) input.current?.blur();
      if (box.current && box.current.getBoundingClientRect().bottom > window.innerHeight - 75)
        box.current.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    }, 220);
    return () => clearTimeout(timer);
  }, [complete, zip, active]);

  return (
    <div className="auto-zip" ref={box}>
      <label htmlFor="service-postal">What’s your ZIP code?</label>
      <div className="zip-cells">
        {Array.from({length:5}, (_, i) => (
          <span key={i} aria-hidden data-next={i === zip.length}>{zip[i]}</span>
        ))}
        <input id="service-postal" ref={input} name="postal" inputMode="numeric"
          autoComplete="postal-code" maxLength={5} value={zip} aria-describedby="zip-status"
          onChange={e => change(e.target.value)}
          onFocus={e => e.target.select()} />
      </div>
      <div id="zip-status" role="status">
        {!complete ? "Enter 5 digits to check coverage automatically." :
          matches.length ? <strong className="text-emerald-800">✓ ZIP {zip} · In service area{active && " · " + active.label}</strong> :
          <strong className="text-amber-800">ZIP {zip} · Coverage unconfirmed</strong>}
      </div>
      {complete && <div className="zip-result" key={zip}>
        <button className="zip-edit" onClick={() => { change(""); input.current?.focus(); }}>Change ZIP</button>
        {matches.length > 1 && <label>Choose your city
          <select value={city} onChange={e => {setCity(e.target.value); setTown(undefined)}}>
            <option value="">Select a city</option>
            {matches.map(a => <option key={a.slug} value={a.slug}>{a.label}</option>)}
          </select>
        </label>}
        {(active || !matches.length) && <>
          <p>{active ? "We’ll confirm your address and appointment time." : "We couldn’t match this ZIP. Request a call to check your address."}</p>
          <TrackedAnchor href="#contact" className="depth-btn depth-schedule"
            gtmEvent={{event:"schedule_click", location:"homepage_auto_zip"}}
            onClick={() => window.dispatchEvent(new CustomEvent("dapl:home-area", {
              detail: {city: active?.city ?? "", state: active?.state ?? "", zip, callback: !active}
            }))}>
            {active ? "Request repair →" : "Request a call →"}
          </TrackedAnchor>
        </>}
        {active && <>
          <HomeMap areas={areas} active={active} onSelect={a => {
            if (a.zips.length === 1) change(a.zips[0], a);
            else setTown(a);
          }} />
          {town && <div role="group" aria-label="Choose ZIP code" className="zip-town">
            <b>{town.label} · Choose ZIP</b>
            {town.zips.map(z => <button key={z} onClick={() => change(z, town)}>{z}</button>)}
          </div>}
        </>}
      </div>}
    </div>
  );
}

export function OfferControls() {
  const [message, setMessage] = useState("Copy code");
  return (
    <div className="home-coupon-actions">
      <button
        type="button"
        className="home-code"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText("NEW15");
            setMessage("Copied ✓");
          } catch {
            setMessage("Use code NEW15");
          }
        }}
      >
        NEW15 <span aria-live="polite">{message}</span>
      </button>
      <TrackedAnchor
        href="#contact"
        onClick={() => window.dispatchEvent(new Event("dapl:apply-offer"))}
        gtmEvent={{
          event: "offer_claim_click",
          location: "savings_section",
          promo_code: "NEW15",
        }}
        className="depth-btn depth-schedule"
      >
        Apply to my request →
      </TrackedAnchor>
    </div>
  );
}

export function HomeStats({ values }: { values: string[] }) {
  const node = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(1);
  useEffect(() => {
    if (
      !node.current ||
      window.matchMedia("(prefers-reduced-motion:reduce)").matches
    )
      return;
    let frame = 0;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const start = performance.now();
      function tick(t: number) {
        const u = Math.max(0, Math.min(1, (t - start) / 850));
        setProgress(1 - (1 - u) ** 3);
        if (u < 1) frame = requestAnimationFrame(tick);
      }
      frame = requestAnimationFrame(tick);
    });
    observer.observe(node.current);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);
  return (
    <div ref={node} className="home-stats">
      {[
        "Google rating",
        "Google reviews",
        "Service areas",
        "Appliance brands",
      ].map((label, i) => (
        <div key={label}>
          <b>
            {!i || progress === 1
              ? values[i]
              : Math.round(Number(values[i]) * progress)}
          </b>
          {label}
        </div>
      ))}
    </div>
  );
}
