"use client";

import { sendGTMEvent } from "@next/third-parties/google";
import { Clock3 } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { housecallProBookingToken, housecallProOrgName } from "@/components/ui/housecall-pro-config";
import { measureOpenAICustomEvent } from "@/lib/openai-pixel";

declare global {
  interface Window {
    HCPWidget?: {
      openModal: () => void;
    };
  }
}

type BookOnlineButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  children?: ReactNode;
  location: string;
  gtmEvent?: Record<string, unknown>;
};

export function BookOnlineButton({
  children,
  className = "",
  gtmEvent,
  location,
  onClick,
  ...props
}: BookOnlineButtonProps) {
  return (
    <button
      {...props}
      type="button"
      data-token={housecallProBookingToken}
      data-orgname={housecallProOrgName}
      onClick={(event) => {
        onClick?.(event);

        if (event.defaultPrevented) {
          return;
        }

        sendGTMEvent({
          event: "schedule_click",
          location,
          link_type: "housecall_pro_modal",
          ...gtmEvent,
        });
        sendGTMEvent({
          event: "book_online_click",
          location,
          link_type: "housecall_pro_modal",
          booking_provider: "housecall_pro",
          ...gtmEvent,
        });
        measureOpenAICustomEvent("booking_started");

        if (window.HCPWidget?.openModal) {
          window.HCPWidget.openModal();
        } else if (window.location.pathname === "/" || document.getElementById("service-assistant")) {
          window.location.assign("/booking");
        }
      }}
      className={`hcp-button ${className}`}
    >
      {children ?? (
        <>
          <Clock3 size={18} aria-hidden="true" className="in-[header]:hidden" />
          Book Online
        </>
      )}
    </button>
  );
}
