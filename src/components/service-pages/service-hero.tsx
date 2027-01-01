"use client";

import Image from "next/image";
import Link from "next/link";
import { SectionHeading } from "../ui/section-heading";
import { Breadcrumbs } from "../ui/breadcrumbs";
import { useEffect, useRef, useState, type ReactNode, type FormEvent } from "react";
import {
  ArrowRight, CalendarDays, Check, ChevronDown, ChevronLeft, CircleCheck,
  Droplets, Ellipsis, Fan, Flame, MapPin, Phone, Plus, Power, Settings2,
  Snowflake, Sparkles, Thermometer, Volume2, Waves, Wrench,
} from "lucide-react";
import { Directory, useLocalArea, type LocalArea } from "../sections/local-navigation";
import { formatPhone } from "../sections/repair-request";
import { sendRepairRequest } from "../sections/send-repair-request";
import { GoogleReviewsBadge } from "../ui/google-reviews-badge";
import { BookOnlineButton } from "../ui/book-online-button";
import { TrackedAnchor } from "../ui/tracked-anchor";
import { ServiceExplorer, type ExplorerData } from "./service-explorer";
import layout from "./service-explorer.module.css";
import styles from "./service-hero.module.css";

type Props = {
  data: ExplorerData;
  coverage: string;
  children: ReactNode;
  fullRequest: ReactNode;
  bookingTitle: string;
  bookingSource: string;
  rating: string;
  reviewCount: string;
  appliance: string;
  slug: string;
  image: string;
  symptoms: string[];
  brands: string[];
};

function symptomIcon(text: string) {
  if (/noise|noisy/.test(text)) return Volume2;
  if (/drain|flow/.test(text)) return Waves;
  if (/Leaking|fill/.test(text)) return Droplets;
  if (/clean/.test(text)) return Sparkles;
  if (/heating|heat|Burner|Ignition/.test(text)) return Flame;
  if (/start|turn on/.test(text)) return Power;
  if (/Temperature|temperature/.test(text)) return Thermometer;
  if (/cool|freez|ice|Frost/.test(text)) return Snowflake;
  if (/spin|Drum/.test(text)) return Fan;
  if (/Other/.test(text)) return Ellipsis;
  return /control|Error/.test(text) ? Settings2 : Wrench;
}

const positions = [45, 85, 69, 13, 39];
const other = "Other issue";

export function ServiceHeading({ eyebrow, title, description }: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  const { area } = useLocalArea();
  const localize = (text: string) => text
    .replaceAll("{city}", area?.city ?? "Charlotte")
    .replaceAll("{location}", area?.label ?? "Charlotte, NC");
  return <SectionHeading eyebrow={eyebrow} title={localize(title)} description={localize(description)} />;
}

export function ServiceBreadcrumbs({ label }: { label: string }) {
  const { area } = useLocalArea();
  return <Breadcrumbs items={[
    { label: "Home", href: "/" },
    { label: "Appliance Repair " + (area?.label || "Charlotte, NC"), href: "/" + (area?.slug || "appliance-repair-charlotte-nc") },
    { label },
  ]} />;
}

export function ServiceHero({ data, coverage, children, fullRequest, bookingTitle, bookingSource, appliance, slug, image, symptoms, brands, rating, reviewCount }: Props) {
  const { area, areas, select } = useLocalArea();
  const [kind, setKind] = useState("");
  const [model, setModel] = useState("");
  const [showFull, setShowFull] = useState(false);
  const lower = useRef<HTMLDivElement>(null);
  const lowerActive = useRef(false);
  const [step, setStep] = useState(0);
  const [issue, setIssue] = useState("");
  const [details, setDetails] = useState("");
  const [brand, setBrand] = useState("");
  const [zip, setZip] = useState("");
  const [checked, setChecked] = useState(false);
  const [confirmed, setConfirmed] = useState<LocalArea>();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [highlight, setHighlight] = useState("");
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
    const sections = document.querySelectorAll("#contact, #types, #brands, #details, #full-request");
    if (hero.current) observer.observe(hero.current);
    sections.forEach(section => observer.observe(section));
    return () => {
      observer.disconnect();
      sections.forEach(section => section.removeAttribute("data-repair-visible"));
    };
  }, []);
  const panel = useRef<HTMLDivElement>(null);
  const matches = areas.filter(a => a.zips.includes(zip));
  const symptom = issue === other ? details.trim() : issue;
  const location = confirmed ? confirmed.label + " · " + zip : zip + " · Coverage to confirm";
  const titles = [
    "What’s wrong with your " + appliance.toLowerCase() + "?",
    "Which brand do you have?", "Where do you need service?",
    "How can we reach you?", "Review your request", "Request received",
  ];

  function go(next: number) {
    setStep(next);
    setError("");
    setHighlight("");
    requestAnimationFrame(() => {
      const el = lowerActive.current ? lower.current : panel.current;
      if (!el) return;
      el.querySelector("h2")?.focus({ preventScroll: true });
      const rect = el.getBoundingClientRect();
      if (rect.top < 125 || rect.bottom > window.innerHeight) {
        el.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion:reduce)").matches ? "instant" : "smooth" });
      }
    });
  }

  function choose(text: string) {
    setIssue(text);
    if (text === other) {
      setError("");
      requestAnimationFrame(() => (lowerActive.current ? lower : panel).current?.querySelector("textarea")?.focus());
    } else go(1);
  }

  function confirmCity(next?: LocalArea) {
    setConfirmed(next);
    if (next) select(next);
    go(3);
  }

  function reset() {
    setKind("");
    setModel("");
    setName("");
    setPhone("");
    setZip("");
    setChecked(false);
    setConfirmed(undefined);
    setBrand("");
    setDetails("");
    setIssue("");
    go(0);
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    if (step === 0) {
      if (!symptom) return setError("Describe the problem first.");
      return go(1);
    }
    if (step === 1) return go(2);
    if (step === 2) {
      if (zip.length !== 5) return setError("Enter a 5-digit ZIP code.");
      setChecked(true);
      if (matches.length === 1 && (!area || area === matches[0])) confirmCity(matches[0]);
      return;
    }
    if (step === 3) {
      if (!name.trim() || phone.replace(/\D/g, "").length !== 10) return setError("Enter your name and a 10-digit US phone number.");
      return go(4);
    }
    if (step !== 4) return;
    setBusy(true);
    setError("");
    try {
      const failure = await sendRepairRequest({
        name: name.trim(), phone, appliance,
        address: confirmed?.label || "",
        zipCode: zip,
        model: model.trim(),
        contactMethod: "Call me",
        leadSource: "service-repair-assistant",
        company: new FormData(e.currentTarget).get("company"),
        message: [
          "Callback requested. Confirm service address and timing by phone.",
          !confirmed && "Coverage not confirmed.",
          kind && "Type: " + kind,
          model.trim() && "Model: " + model.trim(),
          brand.trim() && "Brand: " + brand.trim(),
          "Symptoms: " + symptom,
        ].filter(Boolean).join("\n"),
      });
      if (failure) setError(failure);
      else go(5);
    } catch {
      setError("Connection problem. Please try again or call us.");
    } finally {
      setBusy(false);
    }
  }

  const next = (label: string) => (
    <button className="depth-btn depth-schedule w-full" type="submit">{label}<ArrowRight size={16} /></button>
  );

  function assistant(bottom: boolean) {
    const listId = bottom ? "booking-brands" : "service-brands";
    return (
          <div className={styles.card} id={bottom ? "request-assistant" : "service-assistant"} ref={bottom ? lower : panel} onFocusCapture={() => { lowerActive.current = bottom; }} onClickCapture={() => { lowerActive.current = bottom; }}>
            <div className={styles.progress} aria-hidden>{titles.slice(0,5).map((title,i) => <i key={title} data-active={step >= i} />)}</div>
            <form onSubmit={submit}>
              <input type="text" name="company" autoComplete="off" className="sr-only" aria-hidden tabIndex={-1} />
              <fieldset className={styles.pane} key={step} disabled={busy}>
                {step < 5 && <div className={styles.meta}>
                  {step ? <button type="button" onClick={() => go(step-1)}><ChevronLeft size={16} /> Back</button> : <b>Repair request</b>}
                  <span>Step {step+1} of 5</span>
                </div>}
                <h2 tabIndex={-1}>{titles[step]}</h2>
                {step === 0 && <>
                  {(kind || brand) && <p>{[kind, brand].filter(Boolean).join(" · ")}</p>}
                  <div className={styles.grid}>
                    {[...symptoms, other].map(text => {
                      const Icon = symptomIcon(text);
                      return <button type="button" key={text} data-mark={highlight === text}
                        onMouseEnter={() => setHighlight(text)} onMouseLeave={() => setHighlight("")}
                        onClick={() => choose(text)}><Icon size={22} />{text}</button>;
                    })}
                  </div>
                  {issue === other && <>
                    <textarea required rows={2} maxLength={500} aria-label="Describe the problem" placeholder="Describe the problem"
                      value={details} onChange={e => setDetails(e.target.value)} />
                    {next("Continue")}
                  </>}
                </>}
                {step === 1 && <>
                  <p>{kind || appliance} · {symptom}</p>
                  {brands.length > 0 && <div className={styles.chips}>
                    {brands.slice(0,6).map(b => <button key={b} type="button" onClick={() => {setBrand(b);go(2);}}>{b}</button>)}
                  </div>}
                  <label>Brand (optional)
                    <input value={brand} onChange={e => setBrand(e.target.value)} list={listId} maxLength={80}
                      placeholder={brands.length ? "Select or type your brand" : "Enter your brand"} />
                  </label>
                  <datalist id={listId}>{brands.map(b => <option key={b} value={b} />)}</datalist>
                  <label>Model (optional)
                    <input value={model} onChange={e => setModel(e.target.value)} maxLength={100} placeholder="Model number" />
                  </label>
                  <button type="button" onClick={() => {setBrand("");setModel("");go(2);}}>I’m not sure · Skip this step →</button>
                  {next("Continue")}
                </>}
                {step === 2 && <>
                  <p>{[brand, kind || appliance, symptom].filter(Boolean).join(" · ")}</p>
                  <label>Service ZIP code
                    <input inputMode="numeric" autoComplete="postal-code" maxLength={5} placeholder="5-digit ZIP code"
                      value={zip} onChange={e => {setConfirmed(undefined);setZip(e.target.value.replace(/\D/g,""));setChecked(false);setError("");}} />
                  </label>
                  {!checked ? next("Check ZIP") : <>
                    <p role="status">{matches.length ? "Confirm your city" : "This ZIP is outside our listed routes. We can call to check coverage."}</p>
                    <div className={styles.chips}>
                      {matches.length ? matches.map(a => <button type="button" key={a.slug} onClick={() => confirmCity(a)}>{a.label}</button>) :
                        <button type="button" onClick={() => confirmCity()}>Request a coverage check →</button>}
                    </div>
                  </>}
                </>}
                {(step === 3 || step === 4) && <>
                  <div className={styles.summary}>
                    {[kind ? kind + " · " + symptom : symptom, [brand.trim(),model.trim()].filter(Boolean).join(" · ") || "Brand not specified", location].map((value,i) => (
                      <div key={i}><Check size={16} /><span>{value}</span><button type="button" aria-label={"Edit " + ["problem","brand","ZIP"][i]}
                        onClick={() => {setChecked(false);go(i);}}>Edit</button></div>
                    ))}
                  </div>
                  {step === 3 ? <>
                    <div className={styles.fields}>
                      <label>Your name<input name="name" autoComplete="name" required maxLength={120} placeholder="Full name" value={name} onChange={e => setName(e.target.value)} /></label>
                      <label>Phone number<input name="phone" autoComplete="tel" type="tel" required maxLength={20} placeholder="(980) 555-0100" value={phone} onChange={e => setPhone(formatPhone(e.target.value))} /></label>
                    </div>
                    {next("Review request")}
                  </> : <>
                    <p>{name} · {phone} <button type="button" onClick={() => go(3)}>Edit contacts</button></p>
                    <p>We’ll call to confirm your address and availability.</p>
                    {next(busy ? "Sending…" : confirmed ? "Request Service" : "Request a Call")}
                    <small>By submitting, you agree we may call about this request. <Link href="/privacy-policy">Privacy</Link> · <Link href="/terms-and-conditions">Terms</Link></small>
                  </>}
                </>}
                {step === 5 && <>
                  <p role="status">Thank you. We’ll call to confirm your address and availability.</p>
                  <button type="button" onClick={reset}>Start another request</button>
                </>}
                {error && <p role="alert" className="text-red-800">{error}</p>}
              </fieldset>
            </form>
            <div className={styles.links}>
              <TrackedAnchor href="tel:+19803936588" gtmEvent={{event:"phone_click", location:slug, appliance}}><Phone size={16} /> Call Now</TrackedAnchor>
              <BookOnlineButton location={slug} gtmEvent={{appliance}} disabled={busy}><CalendarDays size={16} /> Book Online</BookOnlineButton>
            </div>
          </div>
    );
  }

  function request(problem?: string, manufacturer?: string) {
    if (busy || step === 5) return;
    lowerActive.current = true;
    if (manufacturer) setBrand(manufacturer);
    if (problem) setIssue(problem);
    setChecked(false);
    go(problem || symptom ? (manufacturer ? 2 : 1) : 0);
  }

  function openDetails() {
    setShowFull(true);
    window.dispatchEvent(new CustomEvent("dapl:service-request", {detail: {
      source: bookingSource, type: appliance, model, name, phone,
      problem: [kind, brand.trim(), symptom].filter(Boolean).join(" — "),
      city: confirmed?.city ?? area?.city, state: confirmed?.state ?? area?.state,
      zip: zip.length === 5 ? zip : "",
    }}));
    requestAnimationFrame(() => document.getElementById("full-request")?.scrollIntoView({block:"start"}));
  }

  return (
    <>
      <section ref={hero} id="top" className={styles.hero} data-start={step === 0}>
        <Image src="/images/appliance-hero-flag-base.png" alt="" fill sizes="100vw" className={styles.flag} />
        <div className={styles.layout}>
          <div className={styles.copy}>
            <div className={styles.row}>
              <GoogleReviewsBadge rating={rating} reviewCount={reviewCount} location={slug} className={styles.rating} />
              {busy ? <span>{location}</span> : (
                <Directory mode="change" className={styles.city} onSelect={() => {
                  lowerActive.current = false;
                  if (step === 5) return reset();
                  setChecked(false);
                  setConfirmed(undefined);
                  setZip("");
                  if (step >= 2) go(2);
                }}>
                  <MapPin size={15} />{area?.label || "Charlotte, NC"}<ChevronDown size={14} />
                </Directory>
              )}
            </div>
            <p className={styles.label}>DAPL Appliance Repair</p>
            <h1>{appliance} Repair <span>in {step >= 3 && !confirmed ? "your area" : area?.label || "Charlotte, NC"}</span></h1>
            {step === 0 && <p className={styles.intro}>Choose a symptom below or tap a point on the {appliance.toLowerCase()}.</p>}
            <div className={styles.proof}><CircleCheck />Same-day options when available <CircleCheck />Clear diagnosis</div>
          </div>
          {assistant(false)}
          <div className={styles.art}>
            <div className={styles.machine}>
              <Image src={image} alt={appliance} fill priority sizes="(max-width: 850px) 45vw, 400px" className="object-contain" />
              {symptoms.map((text,i) => (
                <button key={text} type="button" disabled={busy || step === 5}
                  data-active={highlight === text || issue === text} style={{top: positions[i] + "%"}}
                  onMouseEnter={() => setHighlight(text)} onMouseLeave={() => setHighlight("")}
                  onClick={() => { lowerActive.current = false; choose(text); }}><Plus size={18} /><span>{text}</span></button>
              ))}
            </div>
          </div>
        </div>
      </section>
      <div className={styles.steps}>
        <b>What happens next</b>
        {["Request service", "Diagnosis", "Approve estimate", "Repair & test"].map((text,i) =>
          <div key={text}><span>0{i+1}</span>{text}</div>)}
      </div>
      <ServiceExplorer data={data} appliance={appliance} kind={kind} brand={brand}
        busy={busy || step === 5} selectType={setKind} request={request} coverage={coverage} />
      {children}
      <section id="contact" className={layout.booking}>
        <div className={layout.wrap}>
          <div>
            <small>Book {appliance} service</small>
            <h2 className={layout.title}>{bookingTitle}</h2>
            <p className={layout.intro}>Tell us what changed. We’ll call to confirm your address, model and appointment options.</p>
            <p className={layout.status}>{[kind || appliance, symptom, brand, confirmed?.label || area?.label, zip].filter(Boolean).join(" · ")}</p>
            {step !== 5 && <button className={layout.more} disabled={busy} aria-expanded={showFull}
              aria-controls="full-request" onClick={() => showFull ? setShowFull(false) : openDetails()}>
              {showFull ? "Hide detailed form" : "Add address, preferred time or another appliance"}
            </button>}
          </div>
          {assistant(true)}
        </div>
      </section>
      <div hidden={!showFull} id="full-request" className="scroll-mt-28">{fullRequest}</div>
    </>
  );
}
