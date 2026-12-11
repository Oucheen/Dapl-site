"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

export function SyncHcpButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");

  function sync() {
    setMessage("");
    startTransition(async () => {
      try {
        const response = await fetch("/api/integrations/housecall-pro/sync", { method: "POST" });
        const result = await response.json() as { ok?: boolean; created?: number; updated?: number; errors?: string[]; error?: string };
        if (!response.ok || !result.ok) throw new Error(result.error || "HCP sync failed.");
        setMessage(`HCP: ${result.updated ?? 0} updated, ${result.created ?? 0} created${result.errors?.length ? `, ${result.errors.length} errors` : ""}.`);
        router.refresh();
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "HCP sync failed.");
      }
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={sync}
        disabled={pending}
        className="rounded-xl border border-primary/25 bg-white px-4 py-2.5 text-sm font-black text-primary transition hover:bg-slate-50 disabled:cursor-wait disabled:opacity-60"
      >
        {pending ? "Syncing HCP…" : "Sync HCP"}
      </button>
      {message ? <span className="text-xs font-bold text-muted">{message}</span> : null}
    </div>
  );
}
