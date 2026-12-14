"use client";

import { DispatchPrices } from "./dispatch-prices";
import { usePathname } from "next/navigation";
import { CallWidget } from "@/components/twilio/call-widget";
import { TwilioVoiceProvider } from "@/components/twilio/twilio-voice-provider";

export function AdminRuntimeShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isDispatcherWorkspace =
    pathname === "/admin/pipeline" ||
    pathname.startsWith("/admin/pipeline/") ||
    pathname === "/admin/dispatch" ||
    pathname.startsWith("/admin/dispatch/");

  const prices = pathname === "/admin/leads/login" ? null : <DispatchPrices key={pathname} />;

  if (isDispatcherWorkspace) {
    return <>{children}{prices}</>;
  }

  return (
    <TwilioVoiceProvider>
      {children}
      <CallWidget />
      {prices}
    </TwilioVoiceProvider>
  );
}
