"use client";

import { useEffect, useRef, useState } from "react";
import { WashingMachine, Wind, Refrigerator, Droplets, Flame, Snowflake } from "lucide-react";
import { symptomOptions } from "@/lib/pricebook-search";
import { MarketPrice, PricebookSpend } from "./market-price";

const devices = [
  ["Washer", WashingMachine], ["Dryer", Wind], ["Refrigerator", Refrigerator],
  ["Dishwasher", Droplets], ["Oven", Flame], ["Freezer", Snowflake],
] as const;
const more: Record<string, string[]> = {
  Washer: ["Not starting", "Door locked", "Not agitating", "Shaking", "Stops mid-cycle", "Bad odor"],
  Dryer: ["No power", "Stops early", "Squeaking", "Drum stuck", "Clothes still damp", "Timer stuck"],
  Refrigerator: ["Freezing food", "Water dispenser", "Ice dispenser", "Runs constantly", "Door not sealing", "Freezer warm"],
  Dishwasher: ["No power", "Loud noise", "Door won't latch", "Stops mid-cycle", "Standing water", "Bad odor"],
  Oven: ["Slow preheat", "Temperature off", "Broiler not working", "Burner not heating", "Display blank", "Fan noise"],
  Freezer: ["Too warm", "Runs constantly", "Ice on floor", "Alarm beeping", "Temperature swings", "Not defrosting"],
};
const brands = ["Amana","Bosch","Dacor","Electrolux","Frigidaire","GE","GE Monogram","Jennair","Kitchenaid","LG","Maytag","Samsung","Sears Kenmore","Speed Queen","Sub Zero","Thermador","Whirlpool"];
const field = "mt-1 block w-full rounded-lg border border-slate-200 bg-white p-2.5 text-sm font-medium text-primary";

function CallEstimate() {
  const [device, setDevice] = useState("");
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [age, setAge] = useState("");
  const [code, setCode] = useState("");
  const [details, setDetails] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [expanded, setExpanded] = useState(false);
  const issue = [...selected, details.trim(), code.trim() && "Error code " + code.trim(), age && "Age " + age + " years"].filter(Boolean).join(", ");
  return <div className="space-y-4 text-xs font-semibold text-primary">
    <div className="grid grid-cols-3 gap-2">
      {devices.map(([name, Icon]) => <button key={name} type="button" aria-pressed={device === name}
        onClick={() => { if (device !== name) {
          setDevice(name); setSelected([]); setExpanded(false);
          if (device) { setCode(""); setAge(""); setModel(""); setDetails(""); setBrand(""); }
        } }}
        className="flex items-center justify-center gap-1 rounded-lg border border-slate-200 py-2.5 aria-pressed:bg-primary aria-pressed:text-white">
        <Icon size={15}/>{name === "Refrigerator" ? "Fridge" : name}
      </button>)}
    </div>
    <div className="grid grid-cols-2 gap-2">
      <label>Brand<select className={field} value={brand} onChange={e => setBrand(e.target.value)}>
        <option value="">Any / unknown</option>
        {brands.map(b => <option key={b}>{b}</option>)}
      </select></label>
      <label>Model number<input className={field} placeholder="Optional" maxLength={48} value={model} onChange={e => setModel(e.target.value.toUpperCase())}/></label>
      <label>Age in years<input type="text" inputMode="numeric" maxLength={2} placeholder="Optional" className={field} value={age} onChange={e => setAge(e.target.value.replace(/\D/g,""))}/></label>
      <label>Error code<input className={field} placeholder="Optional" maxLength={16} value={code} onChange={e => setCode(e.target.value.toUpperCase())}/></label>
    </div>
    {device && <fieldset>
      <legend className="font-bold">Symptoms · Select all that apply</legend>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {[...symptomOptions[device], ...more[device].filter(s => expanded || selected.includes(s))].map(s =>
          <button key={s} type="button" aria-pressed={selected.includes(s)}
            className="rounded-full border border-slate-200 px-3 py-2 aria-pressed:bg-primary aria-pressed:text-white"
            onClick={() => setSelected(selected.includes(s) ? selected.filter(x => x !== s) : [...selected,s])}>{s}</button>)}
        <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)} className="px-2 py-1 font-bold text-teal-800">{expanded ? "Show less" : "+ More symptoms"}</button>
      </div>
    </fieldset>}
    <label className="block">Problem or additional details
      <input type="search" className={field} value={details} maxLength={180} placeholder="Describe the problem in your own words" onChange={e => setDetails(e.target.value)}/>
    </label>
    {issue.length > 180 ? <p role="alert">Shorten the description or remove symptoms ({issue.length}/180).</p> :
      <MarketPrice key={model} device={device} brand={brand} modelNumber={model} onModelChange={setModel}
        issue={selected.length || details.trim().length >= 2 || code.trim() ? issue : ""}/>}
  </div>;
}

export function CheckPrice() {
  return <>
    <PricebookSpend compact />
    <button type="button" onClick={() => window.dispatchEvent(new Event("dapl:prices"))}
    aria-haspopup="dialog" aria-keyshortcuts="Alt+P" title="Check Price (Alt+P)"
    className="rounded-full bg-primary px-3 py-2 text-xs font-black text-primary-foreground">
    Check Price
    </button>
  </>;
}

export function DispatchPrices() {
  const modal = useRef<HTMLDialogElement>(null);
  const [session, setSession] = useState(0);

  useEffect(() => {
    const dialog = modal.current!;
    function show() {
      if (dialog.open) return;
      dialog.showModal();
      dialog.scrollTop = 0;
    }
    function shortcut(e: KeyboardEvent) {
      if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.code === "KeyP") {
        e.preventDefault();
        if (!e.repeat) void show();
      }
      if (dialog.open && e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        dialog.close();
      }
    }
    window.addEventListener("keydown", shortcut, true);
    window.addEventListener("dapl:prices", show);
    return () => {
      window.removeEventListener("keydown", shortcut, true);
      window.removeEventListener("dapl:prices", show);
    };
  }, []);

  return (
    <dialog ref={modal} aria-label="Check price"
      className="fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-none w-full max-w-xl overscroll-contain bg-white shadow-xl backdrop:bg-slate-950/40">
      <header className="sticky top-0 z-10 flex items-center justify-between bg-white px-5 py-3">
        <h2 className="text-xl font-black text-primary">Check Price</h2>
        <button type="button" className="ml-auto mr-3 text-xs font-bold text-teal-800" onClick={() => {
          setSession(n => n+1);
          modal.current?.scrollTo(0,0);
        }}>New estimate</button>
        <button type="button" aria-label="Close" className="size-9 rounded-full bg-slate-100 text-xl text-primary hover:bg-slate-200" onClick={() => modal.current?.close()}>×</button>
      </header>
      <div className="px-5 pb-5">
        <CallEstimate key={session} />
      </div>
    </dialog>
  );
}
