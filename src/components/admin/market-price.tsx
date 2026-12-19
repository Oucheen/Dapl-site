"use client";

import { useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import type { MarketReport } from "@/lib/market-prices";

type Lookup = { device: string; brand: string; issue: string };

const dollars = (n: number) => "$" + n.toLocaleString("en-US");

export function MarketPrice({ device, brand, issue }: Lookup) {
  const [pending, setPending] = useState("");
  const [failure, setFailure] = useState<{ key: string; message: string }>();
  const [copied, setCopied] = useState(-1);
  const [result, setResult] = useState<{ key: string; report: MarketReport }>();
  const request = useRef<AbortController | null>(null);
  const key = JSON.stringify({ device, brand, issue });
  const loading = pending === key;
  const error = failure?.key === key ? failure.message : "";
  useEffect(() => () => request.current?.abort(), [key]);
  const report = result?.key === key ? result.report : undefined;
  const primary = report?.repairs[0];
  const ready = device && issue.length >= 2 && issue.length <= 180;

  async function search() {
    if (!ready || loading) return;
    const controller = new AbortController();
    request.current = controller;
    setFailure(undefined);
    setResult(undefined);
    setPending(key);
    try {
      const response = await fetch("/api/admin/pricebook/market", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: key, signal: controller.signal,
      });
      const data = await response.json();
      if (!response.ok) setFailure({ key, message: data.error || "Market search unavailable." });
      else setResult({ key, report: data });
    } catch {
      if (!controller.signal.aborted) setFailure({ key, message: "Could not connect. Try again." });
    } finally {
      if (request.current === controller) setPending("");
    }
  }

  async function copy(n: number, i: number) {
    try {
      await navigator.clipboard.writeText(dollars(n));
      setCopied(i);
      setTimeout(() => setCopied(-1), 1600);
    } catch {
      window.prompt("Copy price", dollars(n));
    }
  }

  return <section aria-label="AI repair estimate" className="space-y-3 rounded-2xl border border-teal-200 bg-teal-50/50 p-3 text-primary">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="text-sm font-bold text-teal-900">North Carolina</span>
      <button type="button" disabled={!ready || loading} onClick={search}
        className="flex items-center justify-center gap-2 rounded-lg bg-teal-800 px-4 py-2.5 text-sm font-bold text-white hover:bg-teal-900 disabled:opacity-60">
        <Sparkles size={16} />{loading ? "Estimating…" : "AI Estimate"}
      </button>
    </div>
    <div aria-live="polite" className="space-y-3 text-xs">
      {!ready && <p>Select an appliance and enter a symptom or part (2–180 characters).</p>}
      {ready && !report && !loading && !error && <p>Use appliance details only. Leave out customer information.</p>}
      {loading && <p>Checking North Carolina prices and estimating parts and labor…</p>}
      {error && <p role="alert" className="text-red-800">{error}</p>}
      {report && primary && <>
        <div className="rounded-xl border border-teal-100 bg-white p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold text-muted">Suggested price</p>
            <span className={report.confidence === "Low" ? "font-semibold text-amber-800" : "font-semibold text-teal-800"}>
              {report.confidence} price confidence
            </span>
          </div>
          <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2">
            <strong className="text-3xl font-black text-teal-900">{dollars(report.quotes[1])}</strong>
            <span className="text-sm font-bold">{dollars(primary.low)} – {dollars(primary.high)}</span>
          </div>
          <h3 className="mt-1 text-sm font-bold">{primary.name}</h3>
          <p className="mt-1 text-muted">Parts {dollars(report.parts)} · Labor {dollars(report.labor)}</p>
          <p className="mt-2 leading-4">{report.rationale}</p>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {report.quotes.map((n, i) => <button type="button" key={i} title="Copy price" onClick={() => copy(n, i)}
            className={"rounded-xl border py-2 text-[11px] font-semibold sm:text-xs " + (i === 1 ? "border-teal-800 bg-teal-800 text-white" : "border-teal-200 bg-white hover:bg-teal-100")}>
            {["Competitive", "Standard", "Premium"][i]}
            <span className="block text-lg font-bold">{copied === i ? "Copied" : dollars(n)}</span>
          </button>)}
        </div>
        {report.repairs.length > 1 && <div className="space-y-1.5">
          <h4 className="font-bold">Other possible repairs</h4>
          {report.repairs.slice(1).map((r,i) => <div key={i} className="flex items-center justify-between gap-2">
            <span>{r.name}</span><b className="shrink-0">{dollars(r.low)} – {dollars(r.high)}</b>
          </div>)}
        </div>}
        {report.offers.length ? <div className="space-y-1 border-t border-teal-200 pt-2">
          <h4 className="font-bold">Published NC prices · {primary.name}</h4>
          {report.offers.map(o => <div key={o.url} className="flex items-center justify-between gap-2">
            <a href={o.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-teal-800 underline underline-offset-2">{o.company} ↗</a>
            <b className="shrink-0">{dollars(o.low)}{o.high !== o.low && " – " + dollars(o.high)}</b>
          </div>)}
        </div> : <p className="text-amber-800">AI estimate only · No comparable NC prices found.</p>}
        <p className="text-muted">Preliminary estimate · Confirm the repair and costs before quoting.</p>
      </>}
    </div>
  </section>;
}
