"use client";

import { useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import { partKinds, type MarketReport } from "@/lib/market-prices";
import { normalize, type indexPrices } from "@/lib/pricebook-search";

type Lookup = { rows?: ReturnType<typeof indexPrices>["rows"]; device: string; brand: string; issue: string; modelNumber: string; onModelChange: (value: string) => void };

const dollars = (n: number) => "$" + n.toLocaleString("en-US");

type Costs = { last?: number | null; today?: number; month?: number; missing?: number; unavailable?: boolean };
const cost = (n?: number | null) => n == null ? "—" : "$" + n.toFixed(5);

export function PricebookSpend({ compact = false }: { compact?: boolean }) {
  const [costs, setCosts] = useState<Costs>();
  useEffect(() => {
    let controller: AbortController | undefined;
    function refresh() {
      controller?.abort();
      const { signal } = controller = new AbortController();
      fetch("/api/admin/pricebook/market", { signal, cache: "no-store" })
        .then(r => r.json()).then(data => {
          if (!signal.aborted) setCosts(previous => data.costs && { ...data.costs, last: previous?.last });
        }).catch(() => {});
    }
    function update(event: Event) {
      controller?.abort();
      setCosts((event as CustomEvent<Costs | undefined>).detail);
    }
    refresh();
    window.addEventListener("dapl:pricebook-costs", update);
    if (compact) window.addEventListener("focus", refresh);
    return () => {
      controller?.abort();
      window.removeEventListener("dapl:pricebook-costs", update);
      window.removeEventListener("focus", refresh);
    };
  }, [compact]);
  if (!costs) return null;
  if (compact) return <aside aria-label="Estimated Pricebook AI spend" title="Estimated Pricebook AI spend · Owner only · Eastern time"
    className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-teal-100 bg-teal-50 px-3 py-2 text-xs tabular-nums text-teal-950">
    <b>AI spend · est.</b>
    {costs.last !== undefined && <span>Last <b>{cost(costs.last)}</b></span>}
    {costs.unavailable ? <span>Totals unavailable</span> : <>
      <span>Today <b>{cost(costs.today)}</b></span>
      <span>Month <b>{cost(costs.month)}</b></span>
      {!!costs.missing && <span>{costs.missing} unpriced</span>}
    </>}
  </aside>;
  return <aside className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-primary">
      <div className="flex justify-between font-semibold"><span>Pricebook AI · estimated spend</span><span>Owner only · ET</span></div>
      <div className="mt-1 flex flex-wrap justify-between gap-1 tabular-nums">
        <span>Last request <b>{cost(costs.last)}</b></span>
        <span>Today <b>{cost(costs.today)}</b></span>
        <span>This month <b>{cost(costs.month)}</b></span>
      </div>
      {costs.unavailable && <p>Usage storage unavailable. Totals may be incomplete.</p>}
      {!!costs.missing && <p>Unpriced requests this month: {costs.missing}</p>}
    </aside>;
}

export function MarketPrice(props: Lookup) {
  return <>
    <Estimate key={JSON.stringify([props.device, props.brand, props.issue])} {...props}
      onCosts={detail => window.dispatchEvent(new CustomEvent("dapl:pricebook-costs", { detail }))} />
  </>;
}

function serviceKey(name: string) {
  return normalize(name).replace(/\b(?:replace|replacement|replacing|of|the)\b/g, " ")
    .replace(/\b(?:assm|assy)\b/g, "assembly").replace(/\s+/g, " ").trim();
}

function Comparison({ rows, device, brand, report }: Required<Pick<Lookup, "rows" | "device" | "brand">> & { report: MarketReport }) {
  const [choice, setChoice] = useState<string>();
  const repair = report.repairs[0];
  const target = serviceKey(repair.name);
  const standard = report.quotes[1];
  const options = rows.flatMap(({ entry, devices, group }) => {
    if (!devices.includes(device) || !["Repair", "Appliance Repair"].includes(entry.category) ||
        (brand && group.length && !group.includes(brand)) || /for diagnostics/i.test(entry.description)) return [];
    const price = Math.round(Number(entry.price.replace(/[$,]/g, "")));
    if (!Number.isFinite(price) || price <= 0) return [];
    const name = serviceKey(entry.name);
    const words = name.split(" ");
    const score = target.split(" ").filter(w => w.length > 2 && words.includes(w)).length;
    const label = entry.name.toLowerCase() + (entry.brandGroup ? " · " + entry.brandGroup : "");
    return [{ id: entry.id, price, label, score, exact: name === target && !!target }];
  }).sort((a,b) => Number(b.exact) - Number(a.exact) || b.score - a.score || a.label.localeCompare(b.label));
  const exact = options.filter(o => o.exact);
  const match = choice === undefined ? (brand && exact.length === 1 ? exact[0] : undefined) : options.find(o => o.id === choice);
  const delta = match ? match.price - standard : 0;
  const sign = delta > 0 ? "+" : delta < 0 ? "−" : "";
  const outside = match && (match.price < repair.low || match.price > repair.high);
  return <div className="space-y-2 border-t border-teal-100 pt-2">
    <label className="block font-bold">Compare with DAPL
      <select className="mt-1 block w-full min-w-0 rounded-lg border border-slate-200 bg-white p-2 font-medium"
        value={match?.id ?? ""} onChange={e => setChoice(e.target.value)}>
        <option value="">Select the same repair to compare</option>
        {options.map(o => <option key={o.id} value={o.id}>{o.label} · {dollars(o.price)}</option>)}
      </select>
    </label>
    {match ? <>
      <div className="grid grid-cols-3 rounded-lg bg-slate-50 py-2 text-center tabular-nums">
        <div>AI estimate<b className="block text-base">{dollars(standard)}</b></div>
        <div>DAPL<b className="block text-base">{dollars(match.price)}</b></div>
        <div className={outside ? "text-amber-800" : "text-teal-800"}>DAPL vs AI
          <b className="block text-sm">{sign}{dollars(Math.abs(delta))} ({sign}{Number((Math.abs(delta) * 100 / standard).toFixed(1))}%)</b>
        </div>
      </div>
      <p className="text-muted">{outside ? "Outside" : "Within"} the AI range · {choice === undefined ? "Matched by name" : "Selected manually"}. Confirm repair scope.</p>
    </> : <p className="text-muted">No unique match. Compare the same part and labor only.</p>}
  </div>;
}

function Estimate({ rows, device, brand, issue, modelNumber, onModelChange, onCosts }: Lookup & { onCosts: (c?: Costs) => void }) {
  const [questions, setQuestions] = useState<string[]>([]);
  const [answers, setAnswers] = useState<string[]>([]);
  const [applied, setApplied] = useState<string[]>([]);
  const dirty = answers.some((value, i) => value !== applied[i]);
  const [pending, setPending] = useState("");
  const [failure, setFailure] = useState<{ key: string; message: string }>();
  const [copied, setCopied] = useState(-1);
  const [result, setResult] = useState<{ key: string; report: MarketReport }>();
  const request = useRef<AbortController | null>(null);
  const key = JSON.stringify({ device, brand, issue, modelNumber: modelNumber.trim() });
  const loading = pending === key;
  const error = failure?.key === key ? failure.message : "";
  useEffect(() => () => request.current?.abort(), [key]);
  const report = result?.key === key ? result.report : undefined;
  const primary = report?.repairs[0];
  const range = primary && (primary.low === primary.high ? dollars(primary.low) : dollars(primary.low) + " – " + dollars(primary.high));
  const reply = report?.needsDiagnosis
    ? "Several issues could cause these symptoms, and the costs can vary quite a bit. Our technician will need to check the appliance before we can give you a reliable price."
    : "If the technician confirms the suspected repair, our preliminary estimate is " + range +
      ", including parts and labor before tax. We’ll confirm the price with you before starting any work.";
  const ready = device && issue.length >= 2 && issue.length <= 180;

  async function search() {
    if (!ready || loading) return;
    const controller = new AbortController();
    request.current = controller;
    setFailure(undefined);
    const feedback = questions.map((question, i) => ({ question, answer: answers[i] || "Unknown" }));
    setPending(key);
    try {
      const response = await fetch("/api/admin/pricebook/market", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...JSON.parse(key), answers: feedback }), signal: controller.signal,
      });
      const data = await response.json();
      if (controller.signal.aborted) return;
      if (!response.ok) setFailure({ key, message: data.error || "Market search unavailable." });
      else if (!feedback.length) {
        onCosts(data.costs);
        setQuestions(data.questions);
        setAnswers(data.questions.map(() => "Unknown"));
      }
      else {
        onCosts(data.costs);
        setApplied(answers);
        setResult({ key, report: data });
      }
    } catch {
      if (!controller.signal.aborted) setFailure({ key, message: "Could not connect. Try again." });
    } finally {
      if (request.current === controller) setPending("");
    }
  }

  async function copy(n: number | string, i: number) {
    const value = typeof n === "string" ? n : dollars(n);
    try {
      await navigator.clipboard.writeText(value);
      setCopied(i);
      setTimeout(() => setCopied(-1), 1600);
    } catch {
      window.prompt("Copy", value);
    }
  }

  return <section aria-label="AI repair estimate" className="space-y-3 rounded-2xl border border-teal-200 bg-teal-50/50 p-3 text-primary">
    <div className="flex flex-wrap items-center justify-between gap-2">
      {rows && <label className="min-w-0 flex-1 text-xs font-bold text-teal-900">
        Model Number <span className="font-normal text-muted">(optional)</span>
        <input value={modelNumber} maxLength={48} autoComplete="off" spellCheck={false}
          onChange={e => {
            setResult(undefined);
            setQuestions([]);
            setPending("");
            setAnswers([]);
            setApplied([]);
            onModelChange(e.target.value.toUpperCase());
          }}
          className="mt-1 block w-full rounded-lg border border-teal-200 bg-white px-3 py-2 text-sm text-primary focus:ring-2 focus:ring-teal-700"
          placeholder="e.g. WF45T6000AW" />
      </label>}
      {!questions.length && <button type="button" disabled={!ready || loading} onClick={search}
        className="flex grow items-center justify-center gap-2 self-end rounded-lg bg-teal-800 px-3 py-2.5 text-sm font-bold text-white hover:bg-teal-900 disabled:opacity-60">
        <Sparkles size={16} />{loading ? "Preparing…" : "Get questions"}
      </button>}
    </div>
    <div aria-live="polite" className="space-y-3 text-xs">
      {!ready && <p>Select an appliance and enter a symptom or part (2–180 characters).</p>}
      {ready && !questions.length && !loading && !error && <p>Step 1 · Prepare questions without web search. No customer details.</p>}
      {loading && !!questions.length && <p>Checking North Carolina prices and estimating parts and labor…</p>}
      {error && <p role="alert" className="text-red-800">{error}</p>}
      {!!questions.length && <fieldset disabled={loading} className="space-y-2">
        <legend className="font-bold text-teal-900">Ask the customer</legend>
        {questions.map((q,i) => <div key={q} role="group" aria-label={q} className="flex flex-wrap items-center justify-between gap-1">
          <span className="min-w-40 flex-1">{q}</span>
          <div className="flex gap-1">
            {["Yes","No","Unknown"].map(a => <button key={a} type="button" aria-pressed={answers[i] === a}
              className="rounded-lg border border-teal-200 bg-white px-2 py-1.5 font-semibold aria-pressed:bg-teal-800 aria-pressed:text-white"
              onClick={() => setAnswers(questions.map((_,j) => i === j ? a : answers[j] || "Unknown"))}>{a}</button>)}
          </div>
        </div>)}
        {dirty && <button type="button" onClick={search} className="w-full rounded-lg bg-teal-800 py-2 font-bold text-white">{loading ? "Searching…" : report ? "Update price search" : "Step 2 · Search NC prices"}</button>}
      </fieldset>}
      {report && primary && !dirty && !loading && <>
        <div className="space-y-2 rounded-xl border border-teal-200 bg-white p-3">
          <div className="flex flex-wrap justify-between gap-1 font-bold">
            <span>{report.needsDiagnosis ? "Diagnosis needed · internal range only" : "Recommended range · NC"}</span>
            <span className={report.confidence === "Low" ? "text-red-800" : report.confidence === "Medium" ? "text-amber-800" : "text-teal-800"}>{report.confidence} price confidence</span>
          </div>
          <strong className="block text-2xl font-black text-teal-900">{range}</strong>
          <p className="font-bold">{primary.name} · Parts and labor before tax</p>
          <p className="leading-4 text-muted">{report.rationale}</p>
          {rows && <Comparison rows={rows} device={device} brand={brand} report={report} />}
          {!rows && report.repairAdvice && <p><b>Repair or replace? </b>{report.repairAdvice}</p>}
          <div className="flex items-center justify-between border-t border-teal-100 pt-2 font-bold">
            What to say
            <button type="button" onClick={() => copy(reply, 4)} className="rounded-lg bg-teal-50 px-2 py-1 text-teal-900">{copied === 4 ? "Copied" : "Copy reply"}</button>
          </div>
          <p className="text-sm leading-5">{reply}</p>
        </div>
        {report.listings.length ? <div className="rounded-xl border border-teal-200 bg-white p-3">
          <h3 className="text-base font-bold">{primary.name}</h3>
          <p className="mt-1 mb-2 text-muted">NC &middot; Includes {dollars(report.labor)} labor &middot; Before tax &middot; Rounded up to $5</p>
          {partKinds.map((kind, i) => {
            const item = report.listings.find(l => l.kind === kind);
            return <div key={kind} className="flex items-center justify-between gap-2 border-t border-teal-100 py-3">
              <div className="min-w-0 space-y-1">
                <h4 className="text-sm font-bold">{["New OEM", "New aftermarket", "Used OEM \u00b7 tested"][i]}</h4>
                {item ? <>
                  <p>Part ${item.price.toFixed(2)} &middot; {item.shipping === null ? "Shipping excluded" : item.shipping ? "+" + dollars(item.shipping) + " shipping" : "Free shipping"}</p>
                  <p className="break-words text-muted">Warranty: {item.warranty || "not listed"}</p>
                  {rows ? <a className="break-all text-teal-800 underline" href={item.url} target="_blank" rel="noopener noreferrer">{item.partNumber} &#8599;</a> : <span>{item.partNumber}</span>}
                  {rows && item.fitUrl !== item.url && <a className="ml-2 text-teal-800 underline" href={item.fitUrl} target="_blank" rel="noopener noreferrer">Model fit &#8599;</a>}
                </> : <p className="text-muted">No matching offer found</p>}
              </div>
              {item && <button type="button" onClick={() => copy(item.total,i)} title="Copy repair total"
                className="shrink-0 rounded-lg bg-teal-800 px-3 py-2 text-center font-semibold text-white hover:bg-teal-900">
                Repair total
                <span className="block text-xl font-bold">{copied === i ? "Copied" : dollars(item.total)}</span>
              </button>}
            </div>;
          })}
          <p className="border-t border-teal-100 pt-2 text-muted">Confirm fit and shipping. Get customer approval for aftermarket or used parts.</p>
        </div> : <>
        <div className="rounded-xl border border-teal-100 bg-white p-3">
          <p className="mt-1 text-muted">Customer parts charge {dollars(report.parts)} · Labor {dollars(report.labor)}</p>
        </div>
        {report.parts > 0 && <div className="space-y-2 rounded-xl border border-teal-100 bg-white p-3">
            <p>{modelNumber.trim() ? "No matching listing found. Check the full model number." : "Enter a model number to look up store prices."}</p>
            {report.partsRange && <p className="flex justify-between gap-2 font-semibold"><span>AI estimate only</span>
              <span>{dollars(report.partsRange.low)} – {dollars(report.partsRange.high)}</span></p>}

        </div>}
        {rows && !report.needsDiagnosis && <div className="grid grid-cols-3 gap-1.5">
          {report.quotes.map((n, i) => <button type="button" key={i} title="Copy price" onClick={() => copy(n, i)}
            className={"rounded-xl border py-2 text-[11px] font-semibold sm:text-xs " + (i === 1 ? "border-teal-800 bg-teal-800 text-white" : "border-teal-200 bg-white hover:bg-teal-100")}>
            {["Competitive", "Standard", "Premium"][i]}
            <span className="block text-lg font-bold">{copied === i ? "Copied" : dollars(n)}</span>
          </button>)}
        </div>}
        </>}
        {report.repairs.length > 1 && <div className="space-y-1.5">
          <h4 className="font-bold">Other possible repairs</h4>
          {report.repairs.slice(1).map((r,i) => <div key={i} className="flex items-center justify-between gap-2">
            <span>{r.name}</span><b className="shrink-0">{dollars(r.low)} – {dollars(r.high)}</b>
          </div>)}
        </div>}
        {!rows ? <p>{report.offers.length ? `Comparable NC repair prices found: ${report.offers.length}` : "AI estimate · No comparable NC prices found."}</p> : report.offers.length ? <div className="space-y-1 border-t border-teal-200 pt-2">
          <h4 className="font-bold">Published NC prices · {primary.name}</h4>
          {report.offers.map(o => <div key={o.url} className="flex items-center justify-between gap-2">
            <a href={o.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-teal-800 underline underline-offset-2">{o.company} ↗</a>
            <b className="shrink-0">{dollars(o.low)}{o.high !== o.low && " – " + dollars(o.high)}</b>
          </div>)}
        </div> : <p className="text-amber-800">AI repair estimate · No comparable NC repair prices found.</p>}
        <p className="text-muted">Preliminary estimate · Confirm the repair and costs before quoting.</p>
      </>}
    </div>
  </section>;
}
