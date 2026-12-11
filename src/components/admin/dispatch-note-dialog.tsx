"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import {
  createDispatchNoteAction,
  deleteDispatchNoteAction,
  updateDispatchNoteAction,
} from "@/app/admin/dispatch/actions";
import type { DispatchNoteRecord } from "@/lib/supabase-dispatch-notes";

function SubmitButton({ editing }: { editing: boolean }) {
  const { pending } = useFormStatus();

  return (
    <button type="submit" disabled={pending} className="rounded-xl bg-primary px-4 py-2.5 text-sm font-black text-primary-foreground disabled:cursor-wait disabled:opacity-60">
      {pending ? "Saving…" : editing ? "Save changes" : "Add note"}
    </button>
  );
}

function DeleteButton() {
  const { pending } = useFormStatus();

  return (
    <button type="submit" disabled={pending} className="rounded-xl border border-red-200 px-4 py-2.5 text-sm font-black text-red-700 disabled:cursor-wait disabled:opacity-60">
      {pending ? "Deleting…" : "Delete"}
    </button>
  );
}

export function DispatchNoteDialog({
  selectedDate,
  technician,
  selectedTechnicians,
  note,
}: {
  selectedDate: string;
  technician: string;
  selectedTechnicians: string[];
  note?: DispatchNoteRecord;
}) {
  const [open, setOpen] = useState(false);
  const editing = Boolean(note);
  const formAction = editing ? updateDispatchNoteAction : createDispatchNoteAction;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={note ? "rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-black text-amber-800 hover:bg-amber-50" : "rounded-full border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-black text-amber-900 hover:bg-amber-100"}
      >
        {note ? "Edit" : "+ Add note"}
      </button>

      {open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="dispatch-note-title" className="w-full max-w-lg rounded-2xl border border-border bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-black uppercase tracking-[0.16em] text-amber-700">Dispatcher note</p>
                <h2 id="dispatch-note-title" className="mt-1 text-2xl font-black text-primary">{editing ? "Edit note" : "Add note for technician"}</h2>
                <p className="mt-1 text-sm font-semibold text-muted">{technician} · {selectedDate}</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg px-2 py-1 text-xl font-bold text-muted hover:bg-slate-100" aria-label="Close">×</button>
            </div>

            <form action={formAction} className="mt-5 grid gap-4">
              {note ? <input type="hidden" name="id" value={note.id} /> : null}
              <input type="hidden" name="serviceDate" value={selectedDate} />
              <input type="hidden" name="technician" value={technician} />
              {selectedTechnicians.map((selectedTechnician) => <input key={selectedTechnician} type="hidden" name="selectedTechnician" value={selectedTechnician} />)}
              <label className="grid gap-1.5 text-sm font-bold text-primary">
                Note
                <textarea name="note" required rows={5} defaultValue={note?.note || ""} placeholder="Important information for today's route..." className="resize-y rounded-xl border border-border px-3 py-2.5 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" />
              </label>
              <label className="grid gap-1.5 text-sm font-bold text-primary">
                Priority
                <select name="priority" defaultValue={note?.priority || "normal"} className="rounded-xl border border-border bg-white px-3 py-2.5 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20">
                  <option value="normal">Normal note</option>
                  <option value="important">Important — show in red</option>
                </select>
              </label>
              <div className="flex justify-end gap-2 border-t border-border pt-4">
                <button type="button" onClick={() => setOpen(false)} className="rounded-xl border border-border px-4 py-2.5 text-sm font-bold text-muted hover:bg-slate-50">Cancel</button>
                <SubmitButton editing={editing} />
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {note ? (
        <form action={deleteDispatchNoteAction} onSubmit={(event) => { if (!window.confirm("Delete this dispatcher note?")) event.preventDefault(); }} className="inline-flex">
          <input type="hidden" name="id" value={note.id} />
          <input type="hidden" name="serviceDate" value={selectedDate} />
          <input type="hidden" name="technician" value={technician} />
          {selectedTechnicians.map((selectedTechnician) => <input key={selectedTechnician} type="hidden" name="selectedTechnician" value={selectedTechnician} />)}
          <DeleteButton />
        </form>
      ) : null}
    </>
  );
}
