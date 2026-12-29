"use client";

import { sendGTMEvent } from "@next/third-parties/google";
import { measureOpenAICustomerAction } from "@/lib/openai-pixel";
import { usePathname } from "next/navigation";
import type { SVGProps } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { announceWidgetOpened, widgetOpenEvent } from "@/components/ui/widget-events";

type ChatStatus = "idle" | "submitting" | "success" | "error";

type ChatStep =
  | "intro"
  | "appliance"
  | "issue"
  | "name"
  | "phone"
  | "email"
  | "address"
  | "date"
  | "time"
  | "confirm";

type LeadDraft = {
  appliance: string;
  issue: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  preferredDate: string;
  preferredWindow: string;
  smsConsent: boolean;
};

const initialDraft: LeadDraft = {
  appliance: "",
  issue: "",
  name: "",
  phone: "",
  email: "",
  address: "",
  preferredDate: "",
  preferredWindow: "",
  smsConsent: false,
};

const chatInviteStorageKey = "dapl_chat_invite_dismissed";
const firstInviteDelayMs = 4500;
const firstInviteHideMs = 16000;
const secondInviteDelayMs = 60000;
const secondInviteHideMs = 72000;

const applianceOptions = [
  "Refrigerator",
  "Washer",
  "Dryer",
  "Dishwasher",
  "Oven",
  "Cooktop",
  "Freezer",
  "Ice Machine",
  "Wine Cooler",
  "Commercial Refrigerator",
  "Not sure",
];

const preferredTimeWindows = [
  "8:00 AM - 10:00 AM",
  "10:00 AM - 12:00 PM",
  "12:00 PM - 2:00 PM",
  "2:00 PM - 4:00 PM",
  "4:00 PM - 6:00 PM",
  "6:00 PM - 8:00 PM",
  "Any time",
];

const defaultIssueOptions = [
  "Not cooling",
  "Not heating",
  "Leaking",
  "No power",
  "Making noise",
  "Won't start",
  "Other issue",
];

const issueOptionsByAppliance: Record<string, string[]> = {
  Refrigerator: [
    "Not cooling evenly",
    "Freezer icing over",
    "Water leaking",
    "Ice maker not working",
    "Buzzing or clicking noise",
    "Door seal or airflow issue",
    "Other issue",
  ],
  Washer: [
    "Not spinning",
    "Not draining",
    "Leaking water",
    "Not filling with water",
    "Loud vibration or banging",
    "Door lock or control issue",
    "Other issue",
  ],
  Dryer: [
    "Not heating",
    "Takes too long to dry",
    "Drum not spinning",
    "Loud noise",
    "Stops mid-cycle",
    "Burning smell or airflow issue",
    "Other issue",
  ],
  Dishwasher: [
    "Not draining",
    "Leaking water",
    "Dishes not clean",
    "Not starting",
    "Grinding or humming noise",
    "Door latch or spray arm issue",
    "Other issue",
  ],
  Oven: [
    "Not heating",
    "Uneven baking",
    "Slow preheat",
    "Won't turn on",
    "Door not closing",
    "Control panel or sensor issue",
    "Other issue",
  ],
  Cooktop: [
    "Burner not heating",
    "Ignition not lighting",
    "Uneven heat",
    "Not turning on",
    "Broken knobs or controls",
    "Gas or electric performance issue",
    "Other issue",
  ],
  Freezer: [
    "Not cold enough",
    "Heavy frost buildup",
    "Water leaking",
    "Loud noise",
    "Temperature fluctuations",
    "Door seal or airflow issue",
    "Other issue",
  ],
  "Ice Machine": [
    "Not making enough ice",
    "Not making ice",
    "Water leaking",
    "Bad ice quality or size",
    "Buzzing or cycling noise",
    "Startup or cooling issue",
    "Other issue",
  ],
  "Wine Cooler": [
    "Wrong temperature",
    "Not cooling",
    "Condensation or water inside",
    "Loud noise",
    "Light, display, or controls issue",
    "Door seal or circulation issue",
    "Other issue",
  ],
  "Commercial Refrigerator": [
    "Not cold enough",
    "Temperature swings",
    "Water leaking",
    "Compressor or fan noise",
    "Door seal or airflow issue",
    "Display, control, or startup issue",
    "Other issue",
  ],
};

function BotIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <rect x="4" y="7" width="16" height="13" rx="4" />
      <path d="M12 7V3M2 13h2m16 0h2M9 13h.01M15 13h.01" />
    </svg>
  );
}

function CloseIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  );
}

function ArrowIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </svg>
  );
}

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function fallbackEmail(phone: string) {
  const normalizedPhone = phone.replace(/[^0-9+]/g, "").replace(/^\+/, "");
  return `chat-${normalizedPhone || "lead"}@daplappliance.local`;
}

export function ChatLeadWidget() {
  const pathname = usePathname();
  const isAdminRoute = pathname?.startsWith("/admin");
  const [isMounted, setIsMounted] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [showInvite, setShowInvite] = useState(false);
  const [step, setStep] = useState<ChatStep>("intro");
  const [draft, setDraft] = useState<LeadDraft>(initialDraft);
  const [inputValue, setInputValue] = useState("");
  const [status, setStatus] = useState<ChatStatus>("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);

  const minDate = useMemo(() => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }, []);

  useEffect(() => {
    if (isAdminRoute) {
      return;
    }

    setIsMounted(true);
    const isInviteDismissed = () =>
      window.sessionStorage.getItem(chatInviteStorageKey) === "1";

    if (isInviteDismissed()) {
      return;
    }

    const showInviteIfAllowed = () => {
      if (!isInviteDismissed()) {
        setShowInvite(true);
      }
    };

    const firstInviteTimer = window.setTimeout(showInviteIfAllowed, firstInviteDelayMs);
    const firstHideTimer = window.setTimeout(() => {
      setShowInvite(false);
    }, firstInviteHideMs);
    const secondInviteTimer = window.setTimeout(showInviteIfAllowed, secondInviteDelayMs);
    const secondHideTimer = window.setTimeout(() => {
      setShowInvite(false);
    }, secondInviteHideMs);

    return () => {
      window.clearTimeout(firstInviteTimer);
      window.clearTimeout(firstHideTimer);
      window.clearTimeout(secondInviteTimer);
      window.clearTimeout(secondHideTimer);
    };
  }, [isAdminRoute]);

  useEffect(() => {
    if (isOpen && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 80);
      return () => window.clearTimeout(focusTimer);
    }
  }, [isOpen, step]);

  useEffect(() => {
    const closeWhenAnotherWidgetOpens = (event: Event) => {
      const widget = (event as CustomEvent<{ widget?: string }>).detail?.widget;

      if (widget !== "chat") {
        setIsOpen(false);
        setShowInvite(false);
      }
    };

    window.addEventListener(widgetOpenEvent, closeWhenAnotherWidgetOpens);

    return () => {
      window.removeEventListener(widgetOpenEvent, closeWhenAnotherWidgetOpens);
    };
  }, []);

  if (isAdminRoute || !isMounted) {
    return null;
  }

  const openChat = () => {
    announceWidgetOpened("chat");
    setIsOpen(true);
    setShowInvite(false);
    window.sessionStorage.setItem(chatInviteStorageKey, "1");
    sendGTMEvent({
      event: "chat_open",
      location: "chat_widget",
    });
  };

  const closeChat = () => {
    setIsOpen(false);
    setShowInvite(false);
    window.sessionStorage.setItem(chatInviteStorageKey, "1");
  };

  const dismissInvite = () => {
    setShowInvite(false);
    window.sessionStorage.setItem(chatInviteStorageKey, "1");
  };

  const resetChat = () => {
    setStep("intro");
    setDraft(initialDraft);
    setInputValue("");
    setStatus("idle");
    setErrorMessage("");
  };

  const setDraftValue = <Key extends keyof LeadDraft>(key: Key, value: LeadDraft[Key]) => {
    setDraft((current) => ({
      ...current,
      [key]: typeof value === "string" ? value.trim() : value,
    }));
  };

  const goToStep = (nextStep: ChatStep, nextInput = "") => {
    setStep(nextStep);
    setInputValue(nextInput);
    setErrorMessage("");
  };

  const handleIntroStart = () => {
    goToStep("appliance");
  };

  const handleOption = (key: keyof LeadDraft, value: string, nextStep: ChatStep) => {
    setDraftValue(key, value);
    goToStep(nextStep);
  };

  const handleTextSubmit = () => {
    const value = inputValue.trim();

    if (step === "issue") {
      if (value.length < 3) {
        setErrorMessage("Tell us a little more about what is happening.");
        return;
      }
      setDraftValue("issue", value);
      goToStep("name");
      return;
    }

    if (step === "name") {
      if (value.length < 2) {
        setErrorMessage("Please enter your name.");
        return;
      }
      setDraftValue("name", value);
      goToStep("phone");
      return;
    }

    if (step === "phone") {
      if (value.length < 7) {
        setErrorMessage("Please enter a phone number we can call.");
        return;
      }
      setDraftValue("phone", value);
      goToStep("email");
      return;
    }

    if (step === "email") {
      if (!value) {
        setDraftValue("email", "");
        goToStep("address");
        return;
      }

      if (!isValidEmail(value)) {
        setErrorMessage("Please enter a valid email address, or skip this step.");
        return;
      }
      setDraftValue("email", value);
      goToStep("address");
      return;
    }

    if (step === "address") {
      if (value.length < 6) {
        setErrorMessage("Please enter the service address.");
        return;
      }
      setDraftValue("address", value);
      goToStep("date");
      return;
    }

    if (step === "date") {
      setDraftValue("preferredDate", value);
      goToStep("time");
      return;
    }

    if (step === "time") {
      setDraftValue("preferredWindow", value);
      goToStep("confirm");
    }
  };

  const submitLead = async () => {
    setStatus("submitting");
    setErrorMessage("");

    const message = [
      `Chat request for ${draft.appliance || "appliance service"}.`,
      `Issue: ${draft.issue}`,
      draft.email ? "" : "Email was not provided by the customer.",
      draft.preferredWindow ? `Preferred time window: ${draft.preferredWindow}` : "",
      draft.smsConsent
        ? "SMS consent: Customer checked the service SMS consent box in the website chat widget."
        : "SMS consent: Not checked in the website chat widget.",
      "Submitted through the website chat widget.",
    ].filter(Boolean).join("\n");

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: draft.name,
          phone: draft.phone,
          email: draft.email || fallbackEmail(draft.phone),
          address: draft.address,
          appliance: draft.appliance === "Not sure" ? "Other / not sure" : draft.appliance,
          promoCode: "",
          leadSource: "chat-widget",
          preferredDate: draft.preferredDate,
          preferredWindow: draft.preferredWindow,
          smsConsent: draft.smsConsent,
          message,
          company: "",
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };

      if (!response.ok) {
        setStatus("error");
        setErrorMessage(data.error ?? "Could not send the request. Please call us instead.");
        return;
      }

      sendGTMEvent({
        event: "generate_lead",
        form_name: "chat-widget",
        appliance: draft.appliance || "unknown",
        promo_code: "",
        lead_source: "chat-widget",
      });
      measureOpenAICustomerAction("lead_created");
      setStatus("success");
      window.sessionStorage.setItem(chatInviteStorageKey, "1");
    } catch {
      setStatus("error");
      setErrorMessage("Network error. Please call us instead.");
    }
  };

  const currentQuestion = {
    intro: "I’m DAPL’s automated assistant. I can collect your service details and send them to our team. For a direct conversation with support, use Live support.",
    appliance: "What appliance are you having trouble with?",
    issue: "What is going on with it?",
    name: "What is your name?",
    phone: "What phone number should we call?",
    email: "What email should we use? You can skip this.",
    address: "What is the service address?",
    date: "Preferred service date? You can skip this.",
    time: "Preferred time window? You can skip this.",
    confirm: "Ready to send this request?",
  }[step];

  const currentIssueOptions =
    issueOptionsByAppliance[draft.appliance] ?? defaultIssueOptions;
  const showTextInput = ["issue", "name", "phone", "email", "address", "date"].includes(step);

  return (
    <div data-widget-collapsed={!isOpen || undefined} className={`pointer-events-none fixed bottom-[14rem] right-3 flex w-[calc(100vw-1.5rem)] max-w-[22rem] flex-col items-end sm:bottom-40 sm:right-5 sm:z-[1400] sm:w-[calc(100vw-2rem)] ${
      isOpen ? "z-[1420]" : "z-[1400]"
    }`}>
      {isOpen ? (
        <section
          className="pointer-events-auto fixed inset-x-0 top-0 flex h-dvh flex-col overflow-hidden bg-white shadow-[0_22px_60px_rgba(15,42,86,0.2)] sm:static sm:mb-3 sm:h-auto sm:max-h-[calc(100dvh-15rem)] sm:w-full sm:rounded-2xl sm:border sm:border-border"
          aria-label="Service request chat"
        >
          <div className="flex shrink-0 items-center justify-between bg-primary px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 text-white">
            <div>
              <p className="text-sm font-bold">DAPL assistant</p>
              <p className="text-xs text-white/75">Automated assistant · bot</p>
            </div>
            <button
              type="button"
              onClick={closeChat}
              aria-label="Close chat"
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/18"
            >
              <CloseIcon className="h-4 w-4" />
            </button>
          </div>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4">
            <div className="rounded-2xl rounded-tl-sm bg-slate-100 px-4 py-3 text-sm leading-6 text-foreground">
              {currentQuestion}
            </div>

            {step === "intro" ? (
              <button
                type="button"
                onClick={handleIntroStart}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-accent px-4 py-3 text-sm font-semibold text-white transition hover:brightness-95"
              >
                Start request
                <ArrowIcon className="h-4 w-4" />
              </button>
            ) : null}

            {step === "appliance" ? (
              <div className="grid grid-cols-2 gap-2">
                {applianceOptions.map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => handleOption("appliance", option, "issue")}
                    className="min-h-11 rounded-xl border border-border bg-white px-3 py-2 text-left text-xs font-semibold leading-snug text-primary transition hover:border-primary/30 hover:bg-primary/5 sm:text-sm"
                  >
                    {option}
                  </button>
                ))}
              </div>
            ) : null}

            {step === "issue" ? (
              <div className="grid grid-cols-2 gap-2">
                {currentIssueOptions.map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => handleOption("issue", option, "name")}
                    className="min-h-11 rounded-xl border border-border bg-white px-3 py-2 text-left text-xs font-semibold leading-snug text-primary transition hover:border-primary/30 hover:bg-primary/5 sm:text-sm"
                  >
                    {option}
                  </button>
                ))}
              </div>
            ) : null}

            {step === "time" ? (
              <div className="grid grid-cols-1 gap-2">
                {preferredTimeWindows.map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => handleOption("preferredWindow", option, "confirm")}
                    className="min-h-11 rounded-xl border border-border bg-white px-3 py-2 text-left text-xs font-semibold leading-snug text-primary transition hover:border-primary/30 hover:bg-primary/5 sm:text-sm"
                  >
                    {option}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setDraftValue("preferredWindow", "");
                    goToStep("confirm");
                  }}
                  className="w-full rounded-full border border-border bg-white px-4 py-2.5 text-sm font-semibold text-primary transition hover:bg-primary/5"
                >
                  Skip time
                </button>
              </div>
            ) : null}

            {showTextInput ? (
              <div className="space-y-2">
                {step === "issue" ? (
                  <textarea
                    ref={(node) => {
                      inputRef.current = node;
                    }}
                    value={inputValue}
                    onChange={(event) => setInputValue(event.target.value)}
                    rows={3}
                    placeholder="Add details if you want"
                    className="w-full resize-none rounded-xl border border-border px-3 py-2 text-sm text-foreground outline-none ring-primary/30 transition focus:border-primary focus:ring-2"
                  />
                ) : (
                  <input
                    ref={(node) => {
                      inputRef.current = node;
                    }}
                    value={inputValue}
                    onChange={(event) => setInputValue(event.target.value)}
                    type={step === "email" ? "email" : step === "phone" ? "tel" : step === "date" ? "date" : "text"}
                    min={step === "date" ? minDate : undefined}
                    placeholder={
                      step === "phone"
                        ? "(980) 555-0100"
                        : step === "address"
                          ? "Street, city, ZIP"
                          : ""
                    }
                    className="w-full rounded-xl border border-border px-3 py-2 text-sm text-foreground outline-none ring-primary/30 transition focus:border-primary focus:ring-2"
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        handleTextSubmit();
                      }
                    }}
                  />
                )}
                <button
                  type="button"
                  onClick={handleTextSubmit}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110"
                >
                  {step === "date" ? "Continue" : "Next"}
                  <ArrowIcon className="h-4 w-4" />
                </button>
                {step === "email" ? (
                  <button
                    type="button"
                    onClick={() => {
                      setDraftValue("email", "");
                      goToStep("address");
                    }}
                    className="w-full rounded-full border border-border bg-white px-4 py-2.5 text-sm font-semibold text-primary transition hover:bg-primary/5"
                  >
                    Skip email
                  </button>
                ) : null}
                {step === "date" ? (
                  <button
                    type="button"
                    onClick={() => {
                      setDraftValue("preferredDate", "");
                      setDraftValue("preferredWindow", "");
                      goToStep("confirm");
                    }}
                    className="w-full rounded-full border border-border bg-white px-4 py-2.5 text-sm font-semibold text-primary transition hover:bg-primary/5"
                  >
                    Skip date
                  </button>
                ) : null}
              </div>
            ) : null}

            {step === "confirm" && status !== "success" ? (
              <div className="space-y-3">
                <div className="rounded-xl border border-border bg-slate-50 px-3 py-3 text-xs leading-5 text-muted">
                  <p>
                    <strong className="text-foreground">Name:</strong> {draft.name}
                  </p>
                  <p>
                    <strong className="text-foreground">Phone:</strong> {draft.phone}
                  </p>
                  {draft.email ? (
                    <p>
                      <strong className="text-foreground">Email:</strong> {draft.email}
                    </p>
                  ) : null}
                  <p>
                    <strong className="text-foreground">Appliance:</strong> {draft.appliance}
                  </p>
                  <p>
                    <strong className="text-foreground">Issue:</strong> {draft.issue}
                  </p>
                  <p>
                    <strong className="text-foreground">Address:</strong> {draft.address}
                  </p>
                  {draft.preferredDate ? (
                    <p>
                      <strong className="text-foreground">Date:</strong> {draft.preferredDate}
                    </p>
                  ) : null}
                  {draft.preferredWindow ? (
                    <p>
                      <strong className="text-foreground">Time:</strong> {draft.preferredWindow}
                    </p>
                  ) : null}
                </div>
                <label className="flex gap-2 rounded-xl border border-border bg-white px-3 py-3 text-xs leading-5 text-muted">
                  <input
                    type="checkbox"
                    checked={draft.smsConsent}
                    onChange={(event) => setDraftValue("smsConsent", event.target.checked)}
                    className="mt-1 h-4 w-4 shrink-0 rounded border-border text-primary focus:ring-primary"
                  />
                  <span>
                    I agree to receive service-related SMS messages from DAPL Appliance Repair about
                    this request, appointments, invoice links, payment reminders, and customer support.
                    Message frequency varies. Message and data rates may apply. Reply STOP to opt out
                    or HELP for help. See{" "}
                    <a href="/privacy-policy" className="font-semibold text-primary hover:underline">
                      Privacy Policy
                    </a>{" "}
                    and{" "}
                    <a
                      href="/terms-and-conditions"
                      className="font-semibold text-primary hover:underline"
                    >
                      Terms
                    </a>
                    .
                  </span>
                </label>
                <button
                  type="button"
                  onClick={submitLead}
                  disabled={status === "submitting"}
                  className="inline-flex w-full items-center justify-center rounded-full bg-accent px-4 py-3 text-sm font-semibold text-white transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {status === "submitting" ? "Sending..." : "Send request"}
                </button>
                <button
                  type="button"
                  onClick={() => goToStep("appliance")}
                  className="w-full rounded-full border border-border bg-white px-4 py-2.5 text-sm font-semibold text-primary transition hover:bg-primary/5"
                >
                  Edit details
                </button>
              </div>
            ) : null}

            {status === "success" ? (
              <div className="space-y-3 rounded-2xl border border-green-500/25 bg-green-50 px-4 py-3 text-sm leading-6 text-foreground">
                <p className="font-semibold">Thanks. Your request was sent.</p>
                <p>We will contact you soon. For urgent service, call now.</p>
                <a
                  href="tel:+19803936588"
                  className="inline-flex w-full items-center justify-center rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-white"
                >
                  Call +1 (980) 393-6588
                </a>
                <button
                  type="button"
                  onClick={resetChat}
                  className="w-full rounded-full border border-border bg-white px-4 py-2.5 text-sm font-semibold text-primary transition hover:bg-primary/5"
                >
                  New chat
                </button>
              </div>
            ) : null}

            {status === "error" && errorMessage ? (
              <p className="rounded-xl border border-accent/25 bg-accent/5 px-3 py-2 text-sm leading-6 text-foreground">
                {errorMessage}
              </p>
            ) : null}
          </div>

          <div className="shrink-0 border-t border-border px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-xs leading-5 text-muted">
            By sending, you agree we may contact you about your request.
          </div>
        </section>
      ) : null}

      {showInvite && !isOpen ? (
        <div className="pointer-events-auto mb-3 mr-1 flex max-w-[18rem] items-start gap-3 rounded-2xl rounded-br-sm border border-border bg-white px-4 py-3 text-sm leading-6 text-foreground shadow-[0_14px_36px_rgba(15,42,86,0.16)]">
          <button
            type="button"
            onClick={openChat}
            className="min-w-0 flex-1 text-left"
          >
            Need help with an appliance? Our assistant bot can collect a quick request here.
          </button>
          <button
            type="button"
            onClick={dismissInvite}
            aria-label="Dismiss chat invitation"
            className="-mr-1 mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-slate-100 hover:text-foreground"
          >
            <CloseIcon className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      <button
        type="button"
        onClick={isOpen ? closeChat : openChat}
        aria-expanded={isOpen}
        aria-label={isOpen ? "Close automated assistant" : "Open automated assistant"}
        title={isOpen ? "Close automated assistant" : "Automated assistant"}
        className={`pointer-events-auto relative h-14 w-14 items-center justify-center rounded-full bg-accent text-white shadow-[0_16px_34px_rgba(207,36,49,0.26)] transition hover:-translate-y-0.5 hover:brightness-95 ${
          isOpen ? "hidden sm:inline-flex" : "inline-flex"
        }`}
      >
        {showInvite && !isOpen ? (
          <span className="absolute -right-0.5 -top-0.5 h-3.5 w-3.5 rounded-full border-2 border-white bg-primary" />
        ) : null}
        {isOpen ? <CloseIcon className="h-5 w-5" /> : <BotIcon className="h-6 w-6" />}
      </button>
    </div>
  );
}

