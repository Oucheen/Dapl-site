"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { WashingMachine, Refrigerator, Flame, Microwave, Snowflake, Wind, Droplets, Search } from "lucide-react";
import type { PricebookEntry } from "@/lib/pricebook";
import { MarketPrice } from "./market-price";
import { symptomOptions, appliances, displayPrice, indexPrices, parseLookup } from "@/lib/pricebook-search";

const icons = [WashingMachine, Wind, Refrigerator, Droplets, Flame, Microwave, Snowflake];
const field = "min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm font-semibold focus:ring-2 focus:ring-primary";
const pill = "rounded-lg border px-3 py-2 text-xs font-bold hover:border-primary";
const active = "border-primary bg-primary text-white";

function quote(entry: PricebookEntry) {
  return entry.price === "$0.00" && entry.description.includes("%") ? entry.description : displayPrice(entry.price);
}

const quickServices: Record<string, string[]> = {
  Repair: ["Repair", "Appliance Repair"],
  Installation: ["Appliance Installation"],
  Fees: ["Trip charge", "FEES"],
  Cleaning: ["Cleaning appliances"],
};

function readableName(value: string) {
  return value.replace(/\bASSM\b/gi, "assembly")
    .replace(/\b[A-Z]{3,}\b/g, word => /^(LED|PCB|LCD|OEM|SXS|NTC|GFCI)$/.test(word) ? word : word.toLowerCase())
    .replace(/^./, letter => letter.toUpperCase());
}

export function PricebookSearch({ entries, initial = "", compact = false }: {
  entries: PricebookEntry[]; initial?: string; compact?: boolean;
}) {
  const { rows, brands } = useMemo(() => indexPrices(entries), [entries]);
  const [query, setQuery] = useState(initial);
  const [brand, setBrand] = useState("");
  const [modelNumber, setModelNumber] = useState("");
  const [device, setDevice] = useState("");
  const [category, setCategory] = useState("");
  const [limit, setLimit] = useState(24);
  const [copied, setCopied] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const parsed = parseLookup(query, brands);
  const selectedBrand = brand || parsed.brand;
  const selectedDevice = device || parsed.device;

  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (input.current?.closest("dialog:not([open])") || (!compact && document.querySelector("dialog[open]"))) return;
      if (((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") ||
        (e.key === "/" && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement))) {
        e.preventDefault();
        input.current?.select();
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [compact]);

  async function copy(entry: PricebookEntry) {
    const value = quote(entry);
    try {
      await navigator.clipboard.writeText(value);
      setCopied(entry.id);
      setTimeout(() => setCopied(id => id === entry.id ? "" : id), 1600);
    } catch {
      window.prompt("Copy price", value);
    }
  }

  const groups = new Map<string, PricebookEntry[]>();
  for (const { entry, group, devices, name, search } of rows) {
    if (category && (compact ? !quickServices[category].includes(entry.category) : category !== entry.category)) continue;
    if (selectedDevice && selectedDevice !== "All" && !devices.includes(selectedDevice)) continue;
    if (selectedBrand && selectedBrand !== "All" && group.length && !group.includes(selectedBrand)) continue;
    if (parsed.symptom && !parsed.symptom.test(name)) continue;
    if (!parsed.words.every(word => search.includes(word))) continue;
    const key = [entry.category, entry.subcategory, name].join("|");
    const items = groups.get(key) || [];
    if (!items.some(item => item.brandGroup === entry.brandGroup && item.price === entry.price && item.description === entry.description)) items.push(entry);
    groups.set(key, items);
  }
  const results = Array.from(groups.entries());
  if (selectedBrand && selectedBrand !== "All") results.sort((a,b) => Number(!!b[1][0].brandGroup) - Number(!!a[1][0].brandGroup));

  function clear() {
    setModelNumber("");
    setQuery(""); setDevice(""); setBrand(""); setCategory(""); setLimit(24);
    input.current?.focus();
  }

  const context = [selectedBrand, selectedDevice].filter(v => v && v !== "All").join(" · ");
  const home = compact && !query.trim() && !context && !category;
  const options = symptomOptions[selectedDevice] || [];
  const symptom = parsed.symptom && options.find(label => parseLookup(label, brands).symptom === parsed.symptom);
  const matching = results.flatMap(([, items]) => items);
  const estimates = selectedDevice && selectedDevice !== "All" && selectedBrand && selectedBrand !== "All" && symptom
    ? matching.filter(e => e.category === "Repair" && e.brandGroup && !/install|clean|diagnostic|additional|add.on/i.test(e.name))
      .map(e => Number(e.price.replace(/[$,]/g, ""))).filter(n => n > 0)
    : [];
  const low = estimates.length ? displayPrice(String(Math.min(...estimates))) : "";
  const high = estimates.length ? displayPrice(String(Math.max(...estimates))) : "";
  function chooseSymptom(label: string) {
    setBrand(selectedBrand);
    setDevice(selectedDevice);
    setCategory("Repair");
    setQuery(label === symptom ? "" : label);
    setLimit(24);
  }

  function priceButton(entry: PricebookEntry) {
    return (
      <button type="button" title="Copy price" aria-label={copied === entry.id ? "Copied" : "Copy " + quote(entry)}
        className="min-h-10 max-w-[45%] rounded-lg px-2 text-right text-lg font-bold tabular-nums text-primary transition-colors hover:bg-blue-50 hover:text-blue-700 focus-visible:ring-2 focus-visible:ring-primary"
        onClick={() => copy(entry)}>
        {copied === entry.id ? <span className="text-sm text-emerald-700">Copied ✓</span> : quote(entry)}
      </button>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-4 text-slate-900">
      <div className={compact ? "space-y-3" : "space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"}>
        <label className="flex items-center gap-3 rounded-xl bg-slate-100 px-4 focus-within:ring-2 focus-within:ring-primary">
          <Search size={19} className="shrink-0 text-primary" />
          <input ref={input} type="search" aria-label="Search prices" value={query}
            onChange={e => { setQuery(e.target.value); setLimit(24);
              if (compact) {
                const next = parseLookup(e.target.value, brands);
                if (next.device) setDevice("");
                if (next.brand) setBrand("");
              } }}
            placeholder={options.length ? "Select a symptom or type another issue" : "LG washer not draining"} className="w-full min-w-0 bg-transparent py-3 font-semibold outline-none" />
          {!compact && <kbd className="hidden shrink-0 text-xs text-muted sm:block">Ctrl K</kbd>}
        </label>
        <div className={compact ? "grid grid-cols-2 gap-2 min-[410px]:grid-cols-3" : "flex flex-wrap gap-2"}>
          {appliances.map((item, i) => {
            if (compact && item === "Microwave") return null;
            const Icon = icons[i];
            return <button key={item} type="button" aria-pressed={selectedDevice === item}
              onClick={() => {
                if (compact && parsed.symptom) { setQuery(""); setBrand(selectedBrand); }
                setModelNumber("");
                setDevice(selectedDevice === item ? "All" : item);
              }}
              className={`${pill} flex grow items-center justify-center gap-1.5 ${selectedDevice === item ? active : "border-slate-200"}`}>
              <Icon size={16} />{compact && item === "Refrigerator" ? "Fridge" : item}
            </button>;
          })}
        </div>
        <div className={compact ? "flex items-center justify-between gap-3" : "grid grid-cols-2 gap-2"}>
          <select aria-label="Brand" className={compact ? field + " flex-1 py-2" : field} value={selectedBrand || "All"} onChange={e => setBrand(e.target.value)}>
            <option value="All">All brands</option>
            {brands.map(b => <option key={b}>{b}</option>)}
          </select>
          {compact ? <button type="button" className="px-2 py-2 text-sm font-bold text-primary hover:underline" onClick={clear}>Clear</button> : <select aria-label="Service" className={field} value={category} onChange={e => setCategory(e.target.value)}>
            <option value="">All services</option>
            {[...new Set(entries.map(e => e.category))].map(c => <option key={c}>{c}</option>)}
          </select>}
        </div>
        {compact && <div className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
          {Object.keys(quickServices).map(service => (
            <button type="button" key={service} aria-pressed={category === service}
              onClick={() => {
                if (service !== "Repair" && parsed.symptom) { setQuery(""); setDevice(selectedDevice); setBrand(selectedBrand); }
                setCategory(category === service ? "" : service);
              }}
              className="grow rounded-lg px-1 py-2 text-xs font-bold text-muted hover:text-primary aria-pressed:bg-white aria-pressed:text-primary aria-pressed:shadow-sm">
              {service}
            </button>
          ))}
        </div>}
      </div>
      {compact && options.length > 0 && (!category || category === "Repair") && (
        <div aria-label="Symptoms" role="group" className="flex flex-wrap gap-1.5">
          {options.map(label => <button type="button" key={label} aria-pressed={symptom === label}
            onClick={() => chooseSymptom(label)}
            className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold text-muted hover:border-primary aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-white">
            {label}
          </button>)}
        </div>
      )}
      {(!category || category === "Repair" || category === "Appliance Repair") && (
        <MarketPrice
          rows={rows}
          modelNumber={modelNumber}
          onModelChange={setModelNumber}
          device={selectedDevice === "All" ? "" : selectedDevice}
          brand={selectedBrand === "All" ? "" : selectedBrand}
          issue={[symptom || (parsed.symptom ? parsed.hint : ""), ...parsed.words].filter(Boolean).join(" ").trim()}
        />
      )}
      {!home && <>
      {compact && estimates.length > 1 && low !== high && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-primary px-4 py-3 text-white">
          <div><p className="text-sm font-bold">DAPL pricebook range</p>
            <p className="text-xs text-blue-100">{estimates.length} alternatives · per repair</p></div>
          <strong className="text-xl tabular-nums">{low} – {high}</strong>
        </div>
      )}
      {compact ? <div className="flex items-center justify-between gap-2 text-sm font-bold text-primary">
        <span>{context || category || "All services"}</span>
        <span aria-live="polite" className="text-xs font-medium text-muted">{results.length} {results.length === 1 ? "result" : "results"}</span>
      </div> : <div className="flex items-center justify-between gap-2 text-xs font-bold text-muted">
        <span aria-live="polite">{results.length} services · Rounded to nearest dollar</span>
        <button type="button" onClick={clear} className="shrink-0 text-primary underline">Clear all</button>
      </div>}
      {!compact && parsed.symptom && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-950">Possible matches only. Confirm the repair with a technician before quoting.</p>}
      {!results.length && <p className="rounded-xl bg-white p-6 text-center">{compact && symptom
        ? "No DAPL price for this symptom. Use the AI questions above for an estimate."
        : "No matches. Try a part name or clear the filters."}</p>}
      <div className={compact ? "divide-y divide-slate-200 border-y border-slate-200" : "divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white"}>
        {results.slice(0, limit).map(([key, items]) => {
          const first = items[0];
          const prices = [...new Set(items.map(e => displayPrice(e.price)))].sort((a,b) => a.localeCompare(b, "en", {numeric:true}));
          if (compact) {
            const [label, ...notes] = first.name.split(" - ");
            const note = readableName(notes.join(" - ")).replace(/ \(([^)]+)\)$/, " · $1");
            const single = items.length === 1;
            const info = [
              !selectedDevice || selectedDevice === "All" ? first.subcategory : "",
              single && (!selectedBrand || selectedBrand === "All" || /built-in/i.test(first.brandGroup)) ? first.brandGroup : "",
              !first.brandGroup ? first.category : "",
              /for diagnostics/i.test(first.description) ? "Diagnostic fee only" : "",
              note,
            ].filter(Boolean).join(" · ");
            const heading = <div className="min-w-0 flex-1">
              <h3 className="text-sm font-bold">{readableName(label)}</h3>
              {info && <p className="mt-0.5 text-xs leading-4 text-muted">{info}</p>}
            </div>;
            return <article key={key} className="py-2">
              {single ? <>
                <div className="flex items-center justify-between gap-2">{heading}{priceButton(first)}</div>
                {first.description && quote(first) !== first.description && <details className="text-xs text-muted">
                  <summary className="cursor-pointer">Details</summary>{first.description}
                </details>}
              </> : <details>
                <summary className="flex cursor-pointer items-center gap-2">
                  {heading}
                  <span className="pr-2 text-right font-bold text-primary">
                    {prices.length === 1 ? prices[0] : prices[0] + " – " + prices.at(-1)}
                    <span className="block text-xs font-medium text-muted">{items.length} options ▾</span>
                  </span>
                </summary>
                {items.map(entry => <div key={entry.id} className="flex items-center justify-between gap-2 border-t border-slate-100 py-1">
                  <div className="flex-1 text-xs text-muted">{entry.brandGroup || entry.category}
                    {entry.description && <p>{entry.description}</p>}
                  </div>
                  {priceButton(entry)}
                </div>)}
              </details>}
            </article>;
          }
          const title = <div className="min-w-0">
            <p className="text-xs font-semibold text-muted">{first.subcategory || first.category}</p>
            <h3 className="mt-1 text-sm font-bold">{first.name}</h3>
          </div>;
          const variants = items.map(entry => (
            <div key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div className="min-w-36 flex-1 text-xs text-muted">
                {entry.brandGroup || "No brand specified"}
                {/for diagnostics/i.test(entry.description) && <strong className="block text-amber-800">Diagnostic fee only</strong>}
                {entry.description && quote(entry) !== entry.description && <details><summary className="cursor-pointer font-bold text-primary">Details</summary>{entry.description}</details>}
              </div>
              <span className="text-xl font-black tabular-nums text-primary">{quote(entry)}</span>
              <button type="button" className={pill + " border-slate-200"} onClick={() => copy(entry)}>{copied === entry.id ? "Copied" : "Copy"}</button>
            </div>
          ));
          return <article key={key} className="p-4">
            {items.length === 1 ? <>{title}{variants}</> :
              <details>
                <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2">
                  {title}
                  <div className="text-right font-black text-primary">
                    {prices.length === 1 ? prices[0] : prices[0] + " – " + prices.at(-1)}
                    <p className="text-xs font-semibold underline">Compare {items.length} options</p>
                  </div>
                </summary>
                <div className="mt-2 divide-y divide-slate-100">{variants}</div>
              </details>}
          </article>;
        })}
      </div>
      {compact && <p className="text-center text-xs text-muted">Estimated prices · Click a price to copy</p>}
      {results.length > limit && <button type="button" className={pill + " w-full " + active} onClick={() => setLimit(limit + 24)}>Show more</button>}
      </>}
    </div>
  );
}
