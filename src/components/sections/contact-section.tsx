"use client";

import Link from "next/link";
import { useLocalArea } from "./local-navigation";
import { FadeUp } from "@/components/ui/fade-up";
import { AddressAutocomplete } from "@/components/ui/address-autocomplete";
import { SectionHeading } from "@/components/ui/section-heading";
import { measureOpenAICustomerAction } from "@/lib/openai-pixel";
import { sendGTMEvent } from "@next/third-parties/google";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Refrigerator,
  WashingMachine,
  Wind,
  Utensils,
  Flame,
  Heater,
  Snowflake,
  IceCreamBowl,
  Wine,
  Store,
  Wrench,
  Check,
  Plus,
  ArrowRight,
  ChevronDown,
  MapPin,
} from "lucide-react";
import {
  issues,
  newUnit,
  describe,
  formatPhone,
  localDate,
  type Unit,
} from "./repair-request";
const icons = [
  Refrigerator,
  WashingMachine,
  Wind,
  Utensils,
  Heater,
  Flame,
  Snowflake,
  IceCreamBowl,
  Wine,
  Store,
  Wrench,
];
const input =
  "mt-2 w-full min-w-0 rounded-xl border border-border bg-white px-3 py-3 text-base font-normal text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";
const choice = (active: boolean) =>
  "rounded-xl border px-3 py-2.5 text-sm font-medium transition " +
  (active
    ? "border-primary bg-primary text-white"
    : "bg-white border-border text-primary hover:border-primary/60");
const initial = {
  phone: "",
  contact: "",
  name: "",
  street: "",
  city: "",
  state: "",
  zip: "",
  unit: "",
  email: "",
  date: "",
  time: "Any time",
};
type ContactSectionProps = {
  home?: boolean;
  eyebrow?: string;
  title?: string;
  description?: string;
  source?: string;
  brandName?: string;
  defaultAppliance?: string;
  defaultPromoCode?: string;
  promoCodeReadOnly?: boolean;
  promoCodeLabel?: string;
  successMessage?: string;
};

export function ContactSection({
  home = false,
  eyebrow = "Contact",
  title = "Request a callback or schedule service",
  description = "Tell us what is going on and we will get back to you shortly. For urgent issues, call us directly.",
  source = "main-contact-form",
  brandName,
  defaultAppliance = "",
  defaultPromoCode = "",
  successMessage = "Thank you — your message was sent. We will contact you soon.",
}: ContactSectionProps = {}) {
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(1);
  const [error, setError] = useState("");
  const review = home || !!brandName;
  const [success, setSuccess] = useState(false);
  const [offer,setOffer] = useState("");
  const promoCode = defaultPromoCode || offer;
  const [units, setUnits] = useState(() => [newUnit(defaultAppliance)]);
  const {area} = useLocalArea();
  const [fields, setFields] = useState(initial);
  useEffect(()=>{
    if(!home)return;
    function applyPromo(){setOffer("NEW15");setSuccess(false)}
    function applyLocation(e: Event){
      if (busy) return;
      setSuccess(false);
      const {city,state,zip,callback}=(e as CustomEvent).detail;
      setStep(1);
      setError("");
      setFields(old => ({
        ...old, city, state, zip,
        contact: callback ? "Call me" : old.contact,
        ...(old.zip && (old.zip !== zip || old.city !== city) ? {street:"", unit:""} : {}),
      }));
    }
    window.addEventListener("dapl:apply-offer",applyPromo);
    window.addEventListener("dapl:home-area",applyLocation);
    return ()=>{ window.removeEventListener("dapl:apply-offer",applyPromo);window.removeEventListener("dapl:home-area",applyLocation); }
  },[home,busy]);
  const lastArea = useRef<string | undefined>(undefined);
  const clearSelectedStreet = useCallback(() => {
    setFields((current) => ({ ...current, street: "" }));
  }, []);
  const [sms, setSms] = useState(false);
  const [draftReady, setDraftReady] = useState(false);
  const [more, setMore] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const key =
    "dapl-request:" + source + ":" + defaultAppliance + ":" + defaultPromoCode;
  useEffect(() => {
    if (!brandName) return;
    function applySelection(event: Event) {
      const selection = (event as CustomEvent).detail;
      if (selection?.source !== source || selection.brand !== brandName || busy) return;
      const { type, problem, answer, city, state, zip } = selection;
      if (!Object.hasOwn(issues, type)) return;
      setStep(1);
      setSuccess(false);
      setError("");
      setUnits(current => {
        const unit = current[0];
        const text = [problem, answer].filter(Boolean).join(" — ");
        const fresh = {
          ...newUnit(type),
          assistantText: text,
          details: text,
          insertedSymptoms: text ? text.split("\n") : [],
        };
        const edited = unit.details !== (unit.assistantText || "") || unit.model || unit.problems.length;
        if (!edited) return [fresh, ...current.slice(1)];
        if (unit.type && unit.type !== type) return [fresh, ...current];
        if (!text || unit.assistantText === text && unit.details.startsWith(text)) return current;
        const details = unit.assistantText && (unit.details === unit.assistantText || unit.details.startsWith(unit.assistantText + "\n"))
          ? text + unit.details.slice(unit.assistantText.length)
          : [text, unit.details].filter(Boolean).join("\n");
        const previous = unit.assistantText?.split("\n") || [];
        return [{ ...unit, type, details, assistantText: text,
          insertedSymptoms: [...(unit.insertedSymptoms || []).filter(line => !previous.includes(line)), ...fresh.insertedSymptoms]
        }, ...current.slice(1)];
      });
      setFields(f => f.street || (!city && !zip) ? f : { ...f, city, state, zip: zip || (city === f.city ? f.zip : "") });
    }
    window.addEventListener("dapl:brand-request", applySelection);
    return () => window.removeEventListener("dapl:brand-request", applySelection);
  }, [source, brandName, busy]);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        const saved = JSON.parse(sessionStorage.getItem(key) || "null");
        if (
          saved?.units?.length &&
          saved.units.every(
            (u: Unit) =>
              typeof u.type === "string" &&
              (!u.type || Object.hasOwn(issues, u.type)) &&
              Array.isArray(u.problems) &&
              typeof u.details === "string" &&
              typeof u.model === "string",
          )
        ) {
          setUnits(saved.units);
          setFields({ ...initial, ...saved.fields });
        }
      } catch {}
      setDraftReady(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [key]);
  useEffect(() => {
    if (!draftReady || success) return;
    try {
      sessionStorage.setItem(key, JSON.stringify({ fields, units }));
    } catch {}
  }, [fields, units, key, draftReady, success]);
  useEffect(() => {
    if (!draftReady || !area) return;
    const frame = requestAnimationFrame(() => {
      const previous = lastArea.current;
      lastArea.current = area.city;
      setFields(f => {
        if (f.street || (f.city && f.city !== previous && f.city !== area.city)) return f;
        const zip = area.zips.includes(f.zip) ? f.zip : area.zips.length === 1 ? area.zips[0] : "";
        return { ...f, city: area.city, state: area.state, zip };
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [area, draftReady, success]);
  const update = (patch: Partial<typeof initial>) => {
    setFields((f) => ({ ...f, ...patch }));
    setError("");
  };
  const addressSelected = useCallback(
    (
      address: Pick<
        typeof initial,
        "street" | "city" | "state" | "zip" | "unit"
      >,
    ) => {
      setFields((f) => ({ ...f, ...address, unit: address.unit || f.unit }));
      setError("");
    },
    [],
  );
  function change(i: number, patch: Partial<Unit>) {
    setUnits((list) => list.map((u, j) => (i === j ? { ...u, ...patch } : u)));
    setError("");
  }
  function go(next: number) {
    setStep(next);
    setError("");
    requestAnimationFrame(() => top.current?.focus());
  }
  const texting = fields.contact !== "" && fields.contact !== "Call me";
  const field = (
    name: keyof typeof initial,
    label: string,
    autoComplete: string,
    placeholder: string,
    maxLength: number,
    pattern?: string,
  ) => (
    <label className="block min-w-0 text-sm font-semibold">
      {label}
      <input
        className={input}
        name={name}
        autoComplete={autoComplete}
        type={name === "phone" ? "tel" : name === "email" ? "email" : "text"}
        inputMode={name === "zip" ? "numeric" : undefined}
        required={!["email", "unit"].includes(name)}
        value={fields[name]}
        maxLength={maxLength}
        pattern={pattern}
        title={
          name === "phone"
            ? "Enter a 10-digit US phone number"
            : name === "zip"
              ? "Enter a 5-digit ZIP code"
              : name === "state"
                ? "Use a two-letter state code"
                : undefined
        }
        placeholder={placeholder}
        onChange={(e) =>
          update({
            [name]:
              name === "phone"
                ? formatPhone(e.target.value)
                : name === "state"
                  ? e.target.value.toUpperCase()
                  : e.target.value,
          })
        }
      />
    </label>
  );
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    if (step === 1) {
      const phone = formatPhone(
        String(new FormData(e.currentTarget).get("phone") || ""),
      );
      if (phone.replace(/\D/g, "").length !== 10)
        return setError("Enter a 10-digit US phone number.");
      update({ phone });
      const missing = units.findIndex(
        (u) =>
          !u.type ||
          (!u.problems.length && !u.details.trim()) ||
          (u.problems.includes("Other") && !u.details.trim()),
      );
      if (missing >= 0) {
        document
          .getElementById("unit-" + missing)
          ?.scrollIntoView({ block: "center" });
        setError(
          "Choose an appliance and describe the issue for item " +
            (missing + 1) +
            ".",
        );
        return;
      }
      if (!fields.contact) return setError("Choose how we should contact you.");
      if (texting && !sms)
        return setError("Please agree to service texts or choose Call me.");
      go(2);
      return;
    }
    const submitted = new FormData(e.currentTarget);
    const {
      name,
      phone,
      email,
      street,
      city,
      state,
      zip,
      unit,
      time,
      date,
      contact,
    } = {
      ...fields,
      ...Object.fromEntries(
        ["name", "street", "city", "state", "zip", "unit", "email"].map((n) => [
          n,
          String(submitted.get(n) ?? fields[n as keyof typeof fields]),
        ]),
      ),
    };
    if (!name.trim() || !street.trim() || !city.trim())
      return setError("Add your name, street and city.");
    const address = [
      street.trim() + (unit.trim() ? " Unit " + unit.trim() : ""),
      city.trim(),
      state + " " + zip,
    ].join(", ");
    const { appliance, model, symptoms } = describe(units);
    const message = [
      brandName && "Brand: " + brandName,
      "ZIP code: " + zip,
      "Preferred contact: " + contact,
      model && "Model / serial: " + model,
      "Symptoms: " + symptoms,
      "Preferred time window: " + time,
      sms && texting
        ? "SMS consent: Customer checked the service SMS consent box on the website form."
        : "SMS consent: Not checked on the website form.",
    ]
      .filter(Boolean)
      .join("\n\n");
    if (message.length > 2800)
      return setError(
        "Please shorten the repair descriptions. Go back to edit them.",
      );
    if (review && step === 2) {
      setFields({ ...fields, name, street, city, state, zip, unit, email });
      go(3);
      return;
    }
    const payload = {
      name: name.trim(),
      phone,
      email: email.trim(),
      address,
      appliance,
      promoCode,
      leadSource: source,
      preferredDate: date,
      preferredWindow: time,
      zipCode: zip,
      model,
      contactMethod: contact,
      smsConsent: sms && texting,
      message,
      company: new FormData(e.currentTarget).get("company"),
    };
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok || !data.ok) {
        setError(
          data.error || "Could not send your request. Please try again.",
        );
        return;
      }
      setSuccess(true);
      setOffer("");
      try {
        sessionStorage.removeItem(key);
      } catch {}
      setUnits([newUnit(defaultAppliance)]);
      setFields(initial);
      setSms(false);
      setMore(false);
      go(1);
      try {
        sendGTMEvent({
          event: "generate_lead",
          form_name: source,
          appliance,
          promo_code: promoCode,
          lead_source: source,
        });
        measureOpenAICustomerAction("lead_created");
      } catch {}
    } catch {
      setError("Connection problem. Please try again or call us.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section id="contact" className="bg-surface py-20">
      <div className="container-shell">
        <FadeUp>
          <SectionHeading
            eyebrow={eyebrow}
            title={title}
            description={description}
          />
        </FadeUp>
        <FadeUp delay={0.08} className="mx-auto mt-9 max-w-2xl">
          <div
            ref={top}
            tabIndex={-1}
            className="scroll-mt-28 rounded-3xl border border-border bg-[#f8fbff] p-4 text-primary shadow-sm outline-none sm:p-8"
          >
            {success ? (
              <div role="status" className="py-8 text-center">
                <Check className="mx-auto mb-4 text-green-700" />
                <h3 className="text-xl font-bold">Request received</h3>
                <p className="my-4">{successMessage}</p>
                <button
                  type="button"
                  className={choice(false)}
                  onClick={() => setSuccess(false)}
                >
                  Start another request
                </button>
              </div>
            ) : (
              <form autoComplete="on" onSubmit={submit}>
                <input
                  className="absolute -left-[9999px] h-0 w-0 opacity-0"
                  name="company"
                  tabIndex={-1}
                  aria-hidden="true"
                  autoComplete="off"
                />
                <div className="mb-5 flex gap-2">
                  {(review ? [1, 2, 3] : [1, 2]).map((n) => (
                    <div
                      key={n}
                      className={
                        "h-1.5 flex-1 rounded-full " +
                        (step >= n ? "bg-primary" : "bg-primary/10")
                      }
                    />
                  ))}
                </div>
                <div className="flex items-center justify-between gap-2 text-xs font-bold uppercase tracking-widest">
                  <span>Step {step} of {review ? 3 : 2}</span>
                  {promoCode && (
                    <span className="rounded-full bg-green-100 px-3 py-1 text-green-900">
                      {promoCode} applied {home && <button type="button" aria-label="Remove promo code" onClick={()=>setOffer("")}>×</button>}
                    </span>
                  )}
                </div>
                <h3 className="mb-5 mt-1 text-2xl font-bold tracking-tight">
                  {step === 1 ? "What needs repair?" : step === 2 ? "Service details" : "Review your request"}
                </h3>
                {home && fields.zip && step === 1 && <p className="mb-4 text-sm font-semibold text-primary">
                  {[fields.city, fields.state].filter(Boolean).join(", ")} {fields.zip}
                </p>}
                <fieldset disabled={busy} className="min-w-0 space-y-5">
                  {step === 3 ? (
                    <div className="space-y-4 rounded-xl border border-border bg-white p-5 text-sm break-words">
                      <strong>{brandName && brandName + " · "} {describe(units).appliance}</strong>
                      <p className="whitespace-pre-line">{describe(units).symptoms}</p>
                      {describe(units).model && <p>Model · {describe(units).model}</p>}
                      <button type="button" className={choice(false)} onClick={() => go(1)}>Edit repair</button>
                      <hr />
                      <p>{fields.name} · {fields.phone} · {fields.contact}<br />{fields.email}</p>
                      <p>{fields.street}{fields.unit && " " + fields.unit}, {fields.city}, {fields.state} {fields.zip}</p>
                      <p>Preferred visit · {fields.date || "Flexible date"} · {fields.time}</p>
                      <button type="button" className={choice(false)} onClick={() => go(2)}>Edit service details</button>
                      <p>We’ll contact you to confirm availability.</p>
                    </div>
                  ) : step === 1 ? (
                    <>
                      {units.map((u, i) => (
                        <div
                          key={i}
                          id={"unit-" + i}
                          className="space-y-4 rounded-2xl border border-border bg-white p-3 sm:p-5"
                        >
                          {units.length > 1 && (
                            <div className="flex items-center justify-between text-sm font-bold">
                              Appliance {i + 1}
                              <button
                                type="button"
                                className="text-accent"
                                onClick={() => {
                                  setUnits(units.filter((_, j) => i !== j));
                                  setError("");
                                }}
                              >
                                Remove
                              </button>
                            </div>
                          )}
                          <div className="grid grid-cols-3 gap-2">
                            {Object.keys(issues).map((type, j) => {
                              const Icon = icons[j];
                              if (j >= 6 && !more && u.type !== type)
                                return null;
                              return (
                                <button
                                  type="button"
                                  key={type}
                                  aria-pressed={u.type === type}
                                  onClick={() => {
                                    if (u.type !== type)
                                      change(i, {
                                        type,
                                        problems: [],
                                        assistantText: "",
                                        insertedSymptoms: [],
                                        details: u.details
                                          .split("\n")
                                          .filter(
                                            (line) =>
                                              !u.insertedSymptoms?.includes(
                                                line,
                                              ),
                                          )
                                          .join("\n"),
                                      });
                                  }}
                                  className={
                                    "relative flex min-h-20 flex-col items-center justify-center gap-2 rounded-xl border p-1 text-center text-[11px] font-semibold transition [overflow-wrap:anywhere] sm:text-sm " +
                                    (u.type === type
                                      ? "border-primary bg-primary text-white"
                                      : "border-border bg-white hover:border-primary/70")
                                  }
                                >
                                  <Icon size={25} strokeWidth={1.65} />
                                  {type}
                                  {u.type === type && (
                                    <Check
                                      size={14}
                                      className="absolute right-1 top-1"
                                    />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                          <button
                            type="button"
                            aria-expanded={more}
                            className="flex items-center gap-1 text-sm font-semibold"
                            onClick={() => setMore(!more)}
                          >
                            {more ? "Show fewer" : "More appliances"}
                            <ChevronDown size={16} />
                          </button>
                          {u.type && (
                            <fieldset>
                              <legend className="mb-2 text-sm font-semibold">
                                What’s wrong?{" "}
                                <span className="font-normal text-muted">
                                  Select all that apply
                                </span>
                              </legend>
                              <div className="flex flex-wrap gap-2">
                                {[...issues[u.type], "Other"].map((problem) => {
                                  const fromAssistant = !!u.assistantText &&
                                    u.details.startsWith(u.assistantText) &&
                                    u.assistantText.split(" — ")[0] === problem;
                                  const active = fromAssistant || u.problems.includes(problem);
                                  return (
                                    <button
                                      type="button"
                                      key={problem}
                                      aria-pressed={active}
                                      className={choice(active)}
                                      onClick={() => {
                                        if (fromAssistant) {
                                          change(i, {
                                            details: u.details.slice(u.assistantText.length).trimStart(),
                                            insertedSymptoms: u.insertedSymptoms.filter(line => !u.assistantText.split("\n").includes(line)),
                                            assistantText: "",
                                          });
                                          return;
                                        }
                                        const lines = u.details.split("\n");
                                        const added = u.insertedSymptoms ?? [];
                                        const insert =
                                          problem !== "Other" &&
                                          !active &&
                                          !lines.includes(problem) &&
                                          u.details.length + problem.length <
                                            1200;
                                        const remove =
                                          active && added.includes(problem);
                                        change(i, {
                                          problems: active
                                            ? u.problems.filter(
                                                (p) => p !== problem,
                                              )
                                            : [...u.problems, problem],
                                          details: insert
                                            ? [u.details, problem]
                                                .filter(Boolean)
                                                .join("\n")
                                            : remove
                                              ? lines
                                                  .filter(
                                                    (line) => line !== problem,
                                                  )
                                                  .join("\n")
                                              : u.details,
                                          insertedSymptoms: insert
                                            ? [...added, problem]
                                            : remove
                                              ? added.filter(
                                                  (p) => p !== problem,
                                                )
                                              : added,
                                        });
                                      }}
                                    >
                                      {problem}
                                    </button>
                                  );
                                })}
                              </div>
                            </fieldset>
                          )}
                          <label className="block text-sm font-semibold">
                            Describe the problem{" "}
                            {u.problems.length > 0 &&
                              !u.problems.includes("Other") &&
                              "(optional)"}
                            <textarea
                              className={input}
                              rows={2}
                              value={u.details}
                              maxLength={1200}
                              placeholder={
                                u.problems.some(
                                  (problem) => problem !== "Other",
                                )
                                  ? "When did it start? Does it happen every time?"
                                  : "What happens when you use it? Any noise, leaks or error codes?"
                              }
                              onChange={(e) =>
                                change(i, { details: e.target.value })
                              }
                            />
                          </label>
                          <details open={u.model ? true : undefined}>
                            <summary className="cursor-pointer text-sm font-semibold">
                              Model or serial number (optional)
                            </summary>
                            <input
                              aria-label="Model or serial number"
                              className={input}
                              autoComplete="off"
                              maxLength={120}
                              value={u.model}
                              onChange={(e) =>
                                change(i, { model: e.target.value })
                              }
                            />
                          </details>
                        </div>
                      ))}
                      <button
                        className="flex items-center gap-2 text-sm font-bold"
                        type="button"
                        onClick={() => {
                          setUnits([...units, newUnit()]);
                          setError("");
                          requestAnimationFrame(() =>
                            document
                              .getElementById("unit-" + units.length)
                              ?.scrollIntoView({ block: "center" }),
                          );
                        }}
                      >
                        <Plus size={18} />
                        Add another appliance
                      </button>
                      {field(
                        "phone",
                        "Phone number",
                        "tel",
                        "(980) 555-0100",
                        24,
                        "\\([0-9]{3}\\) [0-9]{3}-[0-9]{4}",
                      )}
                      <fieldset>
                        <legend className="mb-2 text-sm font-semibold">
                          Preferred contact
                        </legend>
                        <div className="grid grid-cols-3 gap-2">
                          {["Call me", "Text me", "Call or text"].map((c) => (
                            <button
                              type="button"
                              key={c}
                              className={choice(fields.contact === c)}
                              aria-pressed={fields.contact === c}
                              onClick={() => {
                                update({ contact: c });
                                if (c === "Call me") setSms(false);
                              }}
                            >
                              {c}
                            </button>
                          ))}
                        </div>
                      </fieldset>
                      {texting && (
                        <label className="flex gap-3 text-xs leading-5 text-muted">
                          <input
                            type="checkbox"
                            className="mt-1 size-4 shrink-0"
                            checked={sms}
                            onChange={(e) => setSms(e.target.checked)}
                          />
                          I agree to receive service-related SMS messages from
                          DAPL Appliance Repair about my request, appointment
                          updates, invoice links, payment reminders, and
                          customer support. Message frequency varies. Message
                          and data rates may apply. Reply STOP to opt out or
                          HELP for help.
                        </label>
                      )}
                    </>
                  ) : (
                    <>
                      <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-white p-3 text-sm">
                        <div>
                          <strong>{describe(units).appliance}</strong>
                          <div>
                            {fields.phone} · {fields.contact}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="font-bold underline"
                          onClick={() => go(1)}
                        >
                          Edit
                        </button>
                      </div>
                      {field(
                        "name",
                        "Full name",
                        "name",
                        "First and last name",
                        120,
                      )}
                      <fieldset className="min-w-0 space-y-3">
                        <legend className="mb-2 flex items-center gap-2 font-bold">
                          <MapPin size={18} />
                          Service address
                        </legend>
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
                          <div className="col-span-2 sm:col-span-4">
                            <AddressAutocomplete
                              onSelect={addressSelected}
                              onEdit={clearSelectedStreet}
                              street={fields.street}
                              manualInput={field(
                                "street",
                                "Street address",
                                "address-line1",
                                "123 Main St",
                                120,
                                "[0-9][^,]*",
                              )}
                            />
                          </div>
                          <div className="col-span-2">
                            {field(
                              "unit",
                              "Apt / Unit (optional)",
                              "address-line2",
                              "Unit number",
                              30,
                              "[^,]*",
                            )}
                          </div>
                          <div className="col-span-2 sm:col-span-3">
                            {field(
                              "city",
                              "City",
                              "address-level2",
                              "Charlotte",
                              80,
                              "[^,0-9]+",
                            )}
                          </div>
                          {field(
                            "state",
                            "State",
                            "address-level1",
                            "NC",
                            2,
                            "[A-Za-z]{2}",
                          )}
                          <div className="sm:col-span-2">
                            {field(
                              "zip",
                              "ZIP code",
                              "postal-code",
                              "28227",
                              10,
                              "[0-9]{5}(-[0-9]{4})?",
                            )}
                          </div>
                        </div>
                      </fieldset>
                      <fieldset>
                        <legend className="mb-2 text-sm font-semibold">
                          Preferred date (optional)
                        </legend>
                        <div className="flex flex-wrap gap-2">
                          {["Today", "Tomorrow"].map((day, i) => (
                            <button
                              type="button"
                              key={day}
                              className={choice(fields.date === localDate(i))}
                              onClick={() => update({ date: localDate(i) })}
                            >
                              {day}
                            </button>
                          ))}
                          <input
                            type="date"
                            aria-label="Preferred service date"
                            min={localDate()}
                            value={fields.date}
                            onChange={(e) => update({ date: e.target.value })}
                            className="min-h-11 min-w-0 flex-1 rounded-xl border border-border bg-white px-3"
                          />
                        </div>
                      </fieldset>
                      <fieldset>
                        <legend className="mb-2 text-sm font-semibold">
                          Preferred time
                        </legend>
                        <div className="flex flex-wrap gap-2">
                          {["Any time", "Morning", "Afternoon", "Evening"].map(
                            (t) => (
                              <button
                                key={t}
                                type="button"
                                className={choice(fields.time === t)}
                                aria-pressed={fields.time === t}
                                onClick={() => update({ time: t })}
                              >
                                {t}
                              </button>
                            ),
                          )}
                        </div>
                        <p className="mt-2 text-xs text-muted">
                          We’ll contact you to confirm availability before
                          scheduling.
                        </p>
                      </fieldset>
                      {field(
                        "email",
                        "Email (optional)",
                        "email",
                        "you@example.com",
                        254,
                      )}
                    </>
                  )}
                  {error && (
                    <p
                      role="alert"
                      className="text-sm font-semibold text-accent"
                    >
                      {error}
                    </p>
                  )}
                  <div className="flex gap-3">
                    {step > 1 && (
                      <button
                        type="button"
                        className={choice(false)}
                        onClick={() => go(step - 1)}
                      >
                        Back
                      </button>
                    )}
                    <button
                      key={step}
                      type="submit"
                      className="depth-btn depth-schedule flex-1 disabled:opacity-60"
                    >
                      {step === 1
                        ? "Continue"
                        : step === 2 && review ? "Review request" : busy
                          ? "Sending…"
                          : "Request service"}
                      <ArrowRight size={18} />
                    </button>
                  </div>
                </fieldset>
                <p className="mt-4 text-xs leading-5 text-muted">
                  By submitting this form, you agree we may contact you about
                  your request. We do not sell your information. See our{" "}
                  <Link
                    href="/privacy-policy"
                    className="font-semibold text-primary hover:underline"
                  >
                    Privacy Policy
                  </Link>{" "}
                  and{" "}
                  <Link
                    href="/terms-and-conditions"
                    className="font-semibold text-primary hover:underline"
                  >
                    Terms
                  </Link>
                  .
                </p>
              </form>
            )}
          </div>
        </FadeUp>
      </div>
    </section>
  );
}
