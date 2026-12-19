"use client";

import { useEffect, useRef, useState } from "react";
import type { PricebookEntry } from "@/lib/pricebook";
import { PricebookSearch } from "./pricebook-search";
import { PricebookSpend } from "./market-price";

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
  const [data, setData] = useState<{ entries: PricebookEntry[] }>();
  const [error, setError] = useState(false);

  useEffect(() => {
    const dialog = modal.current!;
    const controller = new AbortController();
    async function show() {
      if (dialog.open) return;
      dialog.showModal();
      dialog.scrollTop = 0;
      setError(false);
      if (data) {
        dialog.querySelector<HTMLInputElement>("input[type=search]")?.select();
        return;
      }
      try {
        const response = await fetch("/api/admin/pricebook", { signal: controller.signal });
        if (!response.ok) throw new Error();
        setData(await response.json());
      } catch {
        if (!controller.signal.aborted) setError(true);
      }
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
    if (dialog.open && data) dialog.querySelector<HTMLInputElement>("input[type=search]")?.select();
    return () => {
      controller.abort();
      window.removeEventListener("keydown", shortcut, true);
      window.removeEventListener("dapl:prices", show);
    };
  }, [data]);

  return (
    <dialog ref={modal} aria-label="Check price"
      className="fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-none w-full max-w-xl overscroll-contain bg-white shadow-xl backdrop:bg-slate-950/40">
      <header className="sticky top-0 z-10 flex items-center justify-between bg-white px-5 py-3">
        <h2 className="text-xl font-black text-primary">Check Price</h2>
        <button type="button" aria-label="Close" className="size-9 rounded-full bg-slate-100 text-xl text-primary hover:bg-slate-200" onClick={() => modal.current?.close()}>×</button>
      </header>
      <div className="px-5 pb-5">
        {data ? <PricebookSearch entries={data.entries} compact /> :
          <p role="status">{error ? "Could not load prices. Check your sign-in and reopen the panel." : "Loading prices…"}</p>}
      </div>
    </dialog>
  );
}
