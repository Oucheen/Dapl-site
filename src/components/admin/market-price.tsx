"use client";

import { useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import { marketCities, type MarketReport } from "@/lib/market-prices";

type Lookup = { device: string; brand: string; issue: string };

const dollars = (n: number) => "$" + n.toLocaleString("en-US");

export function MarketPrice({ device, brand, issue }: Lookup) {
  const [city, setCity] = useState(marketCities[0]);
  const [pending, setPending] = useState("");
  const [failure, setFailure] = useState<{ key: string; message: string }>();
  const [copied, setCopied] = useState(-1);
  const [result, setResult] = useState<{ key: string; report: MarketReport }>();
  const request = useRef<AbortController | null>(null);
  const key = JSON.stringify({ device, brand, issue, city });
  const loading = pending === key;
  const error = failure?.key === key ? failure.message : "";
  useEffect(() => () => request.current?.abort(), [key]);
  const report = result?.key === key ? result.report : undefined;
  const summary = report?.summary;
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

  return <section aria-label="Market comparison" className="space-y-3 rounded-2xl border border-teal-200 bg-teal-50/50 p-3 text-primary">
    <div className="flex flex-wrap items-center gap-2">
      <select aria-label="Market city" value={city} disabled={loading}
        onChange={e => setCity(e.target.value)}
        className="min-w-0 grow rounded-lg border border-slate-200 bg-white px-2 py-2.5 text-sm font-semibold">
        {marketCities.map(c => <option value={c} key={c}>{c}, NC</option>)}
      </select>
      <button type="button" disabled={!ready || loading} onClick={search}
        className="flex grow items-center justify-center gap-2 rounded-lg bg-teal-800 px-3 py-2.5 text-sm font-bold text-white hover:bg-teal-900 disabled:opacity-60">
        <Sparkles size={16} />{loading ? "Searching…" : "AI Market Price"}
      </button>
    </div>
    <div aria-live="polite" className="space-y-2 text-xs">
      {!ready && <p>Select an appliance and enter a symptom or part (2–180 characters).</p>}
      {ready && !report && !loading && !error && <p>Use appliance details only. Leave out customer information.</p>}
      {loading && <p>Checking local prices for parts and labor…</p>}
      {error && <p role="alert" className="text-red-800">{error}</p>}
      {report && <>
        <h3 className="text-sm font-bold">{report.repair}</h3>
        {summary ? <>
          <div className="flex flex-wrap items-center justify-between gap-1">
            <span>Local range · parts & labor</span>
            <strong className="text-xl tabular-nums">{dollars(summary.low)} – {dollars(summary.high)}</strong>
          </div>
          <p>Average midpoint <b>{dollars(summary.average)}</b> · {report.offers.length} companies</p>
        </> : <p>Fewer than two comparable local prices. No market estimate available.</p>}
        {report.offers.map(o => <div key={o.url} className="flex items-center justify-between gap-2">
          <a href={o.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-teal-800 underline underline-offset-2">{o.company} ↗</a>
          <b className="shrink-0 tabular-nums">{dollars(o.low)}{o.high !== o.low && " – " + dollars(o.high)}</b>
        </div>)}
        {summary && <>
          <div className="grid grid-cols-3 gap-1.5 pt-1">
            {summary.quotes.map((n, i) => <button type="button" key={i} title="Copy price" onClick={() => copy(n, i)}
              className={"rounded-xl border py-2 font-semibold " + (i === 1 ? "border-teal-800 bg-teal-800 text-white" : "border-teal-200 bg-white hover:bg-teal-100")}>
              {["Competitive", "Standard", "Premium"][i]}
              <span className="block text-lg font-bold">{copied === i ? "Copied" : dollars(n)}</span>
            </button>)}
          </div>
          <p>Standard is the rounded median midpoint. Click to copy. Check costs before quoting.</p>
        </>}
        {report.causes.length > 0 && <p className="leading-5"><b>Possible causes</b> · {report.causes.join(" · ")}</p>}
      </>}
    </div>
  </section>;
}
