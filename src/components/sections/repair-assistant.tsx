"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowRight, Check, ChevronLeft, Clock3, Ellipsis, Flame, Heater,
  IceCreamBowl, MapPin, Phone, Refrigerator, Snowflake, Store,
  Utensils, WashingMachine, Wind, Wine, Wrench,
} from "lucide-react";
import { BookOnlineButton } from "@/components/ui/book-online-button";
import { TrackedAnchor } from "@/components/ui/tracked-anchor";
import { formatPhone, issues } from "./repair-request";
import { sendRepairRequest } from "./send-repair-request";
import styles from "./repair-assistant.module.css";

import { useHomeArea } from "./home-area";

type Area = { slug: string; label: string; zips: string[] };
const icons = [
  Refrigerator, WashingMachine, Wind, Utensils, Heater, Flame,
  Snowflake, IceCreamBowl, Wine, Store, Wrench,
];
const appliances = Object.keys(issues);
const source = "homepage-repair-assistant";

export function RepairAssistant({ areas, children }: { areas: Area[]; children: ReactNode }) {
  const { choose } = useHomeArea();
  const [step, setStep] = useState(0);
  const [zip, setZip] = useState("");
  const [checked, setChecked] = useState(false);
  const [city, setCity] = useState("");
  const [more, setMore] = useState(false);
  const [appliance, setAppliance] = useState("");
  const [issue, setIssue] = useState("");
  const [custom, setCustom] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const started = useRef(false);
  const matches = areas.filter(a => a.zips.includes(zip));

  useEffect(() => {
    if (started.current) heading.current?.focus({ preventScroll: true });
  }, [step]);

  function go(next: number) {
    started.current = true;
    setError("");
    setStep(next);
  }

  function start(label: string) {
    choose(matches.find(a => a.label === label)?.slug ?? "");
    setCity(label);
    go(1);
  }

  function reset() {
    setZip("");
    setChecked(false);
    choose("");
    setCity("");
    setAppliance("");
    setIssue("");
    setMore(false);
    setCustom(false);
    setName("");
    setPhone("");
    go(0);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (step === 0) {
      if (zip.length !== 5) return setError("Enter a 5-digit ZIP code.");
      setChecked(true);
      if (matches.length === 1) start(matches[0].label);
      return;
    }
    if (step === 2 && custom) {
      if (!issue.trim()) return setError("Describe the problem to continue.");
      go(3);
      return;
    }
    if (step !== 3) return;
    if (!name.trim() || phone.replace(/\D/g, "").length !== 10) {
      return setError("Enter your name and a 10-digit US phone number.");
    }
    const company = new FormData(event.currentTarget).get("company");
    setBusy(true);
    setError("");
    try {
      const failure = await sendRepairRequest({
        leadSource: source,
        name: name.trim(),
        phone,
        address: city,
        zipCode: zip,
        appliance,
        message: [
          "Callback requested. Confirm service address and timing by phone.",
          !city && "Coverage not confirmed.",
          "Symptoms: " + issue.trim(),
        ].filter(Boolean).join("\n"),
        contactMethod: "Call me",
        company,
      });
      if (failure) setError(failure);
      else go(4);
    } catch {
      setError("Connection problem. Please try again or call us.");
    } finally {
      setBusy(false);
    }
  }

  const location = city ? city + " · " + zip : zip ? "ZIP " + zip + " · To confirm" : "Location to confirm";
  const title = [
    "Do we service your area?",
    "What needs repair?",
    appliance === "Other / not sure" ? "What’s happening?" : "What’s wrong with your " + appliance.toLowerCase() + "?",
    "How can we reach you?",
    "Request received",
  ][step];

  return (
    <>
      <div className={styles.intro} aria-hidden={step !== 0}>
        <div>{children}</div>
      </div>
      <div id="repair-assistant" className={styles.box}>
        <div className={styles.progress} aria-hidden>
          {[0, 1, 2, 3].map(i => <span key={i} data-active={step >= i} />)}
        </div>
        <form onSubmit={submit} aria-label="Request appliance repair">
          <fieldset key={step} disabled={busy} className={styles.panel}>
            {step > 0 && step < 4 && (
              <div className={styles.nav}>
                <button type="button" onClick={() => go(step - 1)}>
                  <ChevronLeft size={16} /> Back
                </button>
                <span className={city ? styles.good : styles.pending}>
                  <MapPin size={15} /> {location}
                </span>
              </div>
            )}
            {step === 1 && city && (
              <p className={styles.good} role="status"><Check size={16} /> Your ZIP is in our service area.</p>
            )}
            {step === 1 && !city && zip && <p>We’ll call to confirm coverage.</p>}
            <h3 ref={heading} tabIndex={-1}>
              <span className="sr-only">{step < 4 && "Step " + (step + 1) + " of 4. "}</span>{title}
            </h3>

            {step === 0 && <>
              <div className={styles.entry}>
                <label>
                  <MapPin size={19} aria-hidden />
                  <input aria-label="Service ZIP code" inputMode="numeric" autoComplete="postal-code"
                    placeholder="Enter ZIP code" value={zip} maxLength={5}
                    onChange={e => {
                      choose("");
                      setZip(e.target.value.replace(/\D/g, "").slice(0, 5));
                      setError("");
                      setChecked(false);
                    }} />
                </label>
                <button type="submit" className="depth-btn depth-schedule">Check ZIP <ArrowRight size={16} /></button>
              </div>
              {checked && matches.length > 1 && <>
                <p role="status">Choose your city</p>
                <div className={styles.options}>
                  {matches.map(a => <button key={a.label} type="button" onClick={() => start(a.label)}>{a.label}</button>)}
                </div>
              </>}
              {checked && !matches.length && <>
                <p className={styles.pending} role="status">We couldn’t match this ZIP. We can call to confirm coverage.</p>
                <button type="button" className={styles.link} onClick={() => start("")}>Continue with {zip} →</button>
              </>}
            </>}

            {step === 1 && (
              <div className={styles.grid}>
                {appliances.map((type, index) => {
                  const Icon = icons[index] || Wrench;
                  return (
                    <button type="button" key={type} hidden={!more && index >= 5} onClick={() => {
                      if (type !== appliance) {
                        setCustom(false);
                        setIssue("");
                      }
                      setAppliance(type);
                      go(2);
                    }}><Icon aria-hidden />{type}</button>
                  );
                })}
                <button type="button" aria-expanded={more} onClick={() => setMore(!more)}>
                  <Ellipsis aria-hidden />{more ? "Less" : "More"}
                </button>
              </div>
            )}

            {step === 2 && <>
              <div className={styles.options}>
                {issues[appliance].map(problem => (
                  <button type="button" key={problem} onClick={() => {
                    setIssue(problem);
                    setCustom(false);
                    go(3);
                  }}>{problem}<ArrowRight size={16} /></button>
                ))}
                <button type="button" aria-expanded={custom} onClick={() => {
                  if (!custom) setIssue("");
                  setCustom(true);
                }}>Other issue <ArrowRight size={16} /></button>
              </div>
              {custom && <>
                <textarea required maxLength={500} rows={2} aria-label="Describe the problem"
                  placeholder="Describe the problem" value={issue} onChange={e => setIssue(e.target.value)} />
                <button type="submit" className="depth-btn depth-schedule w-full">Continue <ArrowRight size={16} /></button>
              </>}
            </>}

            {step === 3 && <>
              <div className={styles.summary}>
                <p><Check size={16} /> {appliance}</p>
                <p><Check size={16} /> {issue}</p>
              </div>
              <input type="text" className="sr-only" name="company" tabIndex={-1} aria-hidden autoComplete="off" />
              <div className={styles.fields}>
                <label>Your name
                  <input required name="name" maxLength={120} autoComplete="name" placeholder="Full name"
                    value={name} onChange={e => setName(e.target.value)} />
                </label>
                <label>Phone number
                  <input required type="tel" name="phone" autoComplete="tel" placeholder="(980) 555-0100"
                    maxLength={20} value={phone} onChange={e => setPhone(formatPhone(e.target.value))} />
                </label>
              </div>
              <button type="submit" className="depth-btn depth-schedule w-full">
                {busy ? "Sending…" : city ? "Request Service" : "Request a Call"} <ArrowRight size={16} />
              </button>
              <small>We’ll call to confirm your address and availability. <Link href="/privacy-policy">Privacy Policy</Link> · <Link href="/terms-and-conditions">Terms</Link></small>
            </>}

            {step === 4 && <>
              <p role="status">Thank you, {name}. We’ll call to confirm your address and appointment time.</p>
              <button type="button" className={styles.link} onClick={reset}>Start another request</button>
            </>}
            {error && <p role="alert" className="text-red-800">{error}</p>}
          </fieldset>
        </form>
        {step !== 4 && <div className={styles.links}>
          {step === 0 ? (
            <button type="button" onClick={() => { setZip(""); setChecked(false); start(""); }}>Skip ZIP &amp; start repair</button>
          ) : (
            <TrackedAnchor href="tel:+19803936588" gtmEvent={{ event: "phone_click", location: "homepage_hero" }}>
              <Phone size={15} /> Call Now
            </TrackedAnchor>
          )}
          <BookOnlineButton location="homepage_hero" disabled={busy}><Clock3 size={16} /> Book Online</BookOnlineButton>
        </div>}
      </div>
    </>
  );
}
