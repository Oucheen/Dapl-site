import { ZipSearch } from "./home-controls";
import { homeAreas } from "./service-areas-section";
import { FadeUp } from "@/components/ui/fade-up";
import { BookOnlineButton } from "@/components/ui/book-online-button";
import { GoogleReviewsBadge } from "@/components/ui/google-reviews-badge";
import { MobileStickyActions } from "@/components/ui/mobile-sticky-actions";
import { TrackedAnchor } from "@/components/ui/tracked-anchor";
import { CalendarCheck, CheckCircle2, Phone } from "lucide-react";
import Image from "next/image";

const highlights = ["Same-day options", "Clear pricing", "Local team"];

export function Hero({
  rating,
  reviewCount,
}: {
  rating?: string;
  reviewCount?: string;
}) {
  return (
    <section
      id="top"
      className="relative overflow-hidden bg-white xl:min-h-[calc(100svh-5rem)]"
    >
      <Image
        src="/hero-placeholder.webp"
        alt=""
        fill
        priority
        sizes="100vw"
        className="home-photo object-cover"
      />
      <div className="container-shell relative">
        <FadeUp>
          <GoogleReviewsBadge
            location="homepage_hero"
            className="home-rating inline-flex"
            rating={rating}
            reviewCount={reviewCount}
          />
          <p className="text-xs font-black uppercase tracking-[0.3em] text-primary/75 sm:text-sm">
            Charlotte &amp; Triad Appliance Repair
          </p>
          <h1 className="mt-4 text-4xl font-black leading-[0.98] tracking-tight text-foreground sm:text-5xl lg:text-6xl">
            We Fix It Right. <br />
            <span className="text-accent">The First Time.</span>
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-8 text-muted">
            Appliance repair in Charlotte, Greensboro, Winston‑Salem and nearby
            communities in North and South Carolina.
          </p>
          <ul className="home-proof">
            {highlights.map((item) => (
              <li
                key={item}
                className="flex items-center gap-2 text-sm font-semibold text-foreground"
              >
                <CheckCircle2 size={15} className="text-blue-700" aria-hidden />
                {item}
              </li>
            ))}
          </ul>
          <div className="home-actions">
            <TrackedAnchor
              href="#contact"
              gtmEvent={{
                event: "schedule_click",
                location: "homepage_hero",
              }}
              className="depth-btn depth-schedule"
            >
              <CalendarCheck size={18} aria-hidden="true" />
              Request a Call
            </TrackedAnchor>
            <BookOnlineButton
              location="homepage_hero"
              className="depth-btn depth-book"
            />
            <TrackedAnchor
              href="tel:+19803936588"
              gtmEvent={{
                event: "phone_click",
                location: "homepage_hero",
                link_type: "primary_cta",
              }}
              className="depth-btn depth-call"
            >
              <Phone className="h-4 w-4" aria-hidden="true" />
              Call +1 (980) 393-6588
            </TrackedAnchor>
          </div>

          <ZipSearch areas={homeAreas} />
        </FadeUp>
      </div>

      <MobileStickyActions home />
    </section>
  );
}
