"use client";

import { useRef, useState } from "react";
import VoiceReview from "@/app/admin/calls/housecall-voice/voice-review";
import type { DispatchMapJob } from "@/components/admin/dispatch-map";

export default function CallRecordingDialog({ mapsApiKey, jobs, dispatchDate }: {
  mapsApiKey?: string; jobs: DispatchMapJob[]; dispatchDate: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [hasOpened, setHasOpened] = useState(false);
  const [withMap, setWithMap] = useState(true);

  return (
    <>
      <button type="button" className="rounded-full bg-primary px-3 py-2 text-xs font-black text-primary-foreground hover:bg-primary/90"
        onClick={() => {
          setHasOpened(true);
          setWithMap(window.matchMedia("(min-width: 1024px)").matches);
          dialog.current?.showModal();
        }}>
        Upload call recording
      </button>
      <dialog ref={dialog} aria-labelledby="dispatch-call-title"
        className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-lg has-[[data-call-draft]]:max-w-6xl has-[[data-map-view]]:max-w-none has-[[data-map-view]]:max-h-[98dvh] group overflow-y-auto overscroll-contain rounded-2xl border border-border bg-background p-4 text-foreground shadow-xl backdrop:bg-black/50">
        <div className="flex items-center justify-between gap-3">
          <h2 id="dispatch-call-title" className="text-xl font-black text-primary">
            <span className="group-has-[[data-new-job]]:hidden">Review call recording</span>
            <span className="hidden group-has-[[data-new-job]]:inline">New Job</span>
          </h2>
          <button type="button" className="ml-auto hidden rounded-lg border border-border bg-white px-3 py-2 text-sm font-bold text-primary group-has-[[data-new-job]]:block"
            onClick={() => setWithMap(!withMap)}>
            <span className="hidden lg:inline">{withMap ? "Hide map" : "Show map"}</span>
            <span className="lg:hidden">{withMap ? "Job details" : "Map"}</span>
          </button>
          <button type="button" autoFocus onClick={() => dialog.current?.close()}
            className="rounded-lg border border-border bg-white px-3 py-2 text-sm font-bold text-primary">
            Close
          </button>
        </div>
        {hasOpened && <VoiceReview showTravel prepareDraft compact mapsApiKey={mapsApiKey} mapView={withMap ? { jobs, dispatchDate } : undefined} />}
      </dialog>
    </>
  );
}
