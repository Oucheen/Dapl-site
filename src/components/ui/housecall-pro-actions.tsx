"use client";

import { CalendarCheck, Phone } from "lucide-react";
import { BookOnlineButton } from "@/components/ui/book-online-button";
import { TrackedAnchor } from "@/components/ui/tracked-anchor";

export function HousecallProActions() {
  return (
    <>
      <TrackedAnchor
        href="#contact"
        gtmEvent={{
          event: "schedule_click",
          location: "booking_page_hero",
          link_type: "primary_cta",
        }}
        className="depth-btn depth-schedule w-full sm:w-auto"
      >
        <CalendarCheck size={18} aria-hidden="true" />
        Schedule Your Repair
      </TrackedAnchor>
      <BookOnlineButton
        location="booking_page_hero"
        className="depth-btn depth-book w-full sm:w-auto"
      />
      <TrackedAnchor
        href="tel:+19803936588"
        gtmEvent={{
          event: "phone_click",
          location: "booking_page_hero",
          link_type: "primary_cta",
        }}
        className="depth-btn depth-call w-full sm:w-auto"
      >
        <Phone className="h-4 w-4" aria-hidden="true" />
        Call +1 (980) 393-6588
      </TrackedAnchor>
    </>
  );
}
