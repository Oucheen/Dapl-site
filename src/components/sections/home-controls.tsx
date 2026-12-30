"use client";
import { MapPin } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { TrackedAnchor } from "@/components/ui/tracked-anchor";

export function ZipSearch() {
  return (
    <form
      className="home-search"
      action="#service-areas"
      onSubmit={(e) => {
        e.preventDefault();
        const zip = String(new FormData(e.currentTarget).get("postal"));
        window.dispatchEvent(new CustomEvent("dapl:coverage", { detail: zip }));
        document.getElementById("service-areas")?.scrollIntoView();
      }}
    >
      <MapPin size={18} aria-hidden />
      <input
        name="postal"
        aria-label="Service ZIP code"
        inputMode="numeric"
        autoComplete="postal-code"
        required
        pattern="[0-9]{5}"
        maxLength={5}
        placeholder="Enter your ZIP code"
      />
      <button>Check coverage →</button>
    </form>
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
