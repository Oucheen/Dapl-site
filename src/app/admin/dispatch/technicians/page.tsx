import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentAdminPermissions } from "@/lib/admin-auth";
import { getCrmTechnicianNames } from "@/lib/crm-technicians";
import { listManualDispatchJobs } from "@/lib/supabase-dispatch-jobs";
import {
  dispatchTechniciansTableSql,
  listDispatchTechnicians,
} from "@/lib/supabase-dispatch-technicians";
import { listSupabaseLeads } from "@/lib/supabase-leads";
import {
  addDispatchTechnicianAction,
  deleteDispatchTechnicianAction,
  updateDispatchTechnicianAction,
} from "./actions";

export const dynamic = "force-dynamic";

function getValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function getNotice(value: string | string[] | undefined) {
  const notice = getValue(value);

  if (notice === "added") return "Technician was added.";
  if (notice === "updated") return "Technician list was updated.";
  if (notice === "deleted") return "Technician was removed from Dispatch.";
  return "";
}

function getError(value: string | string[] | undefined) {
  const error = getValue(value);

  if (error === "name_required") return "Technician name is required.";
  return error || "";
}

export default async function DispatchTechniciansPage({
  searchParams,
}: {
  searchParams?: Promise<{ notice?: string | string[]; error?: string | string[] }>;
}) {
  const permissions = await getCurrentAdminPermissions();

  if (!permissions.user) {
    redirect("/admin/leads/login?returnTo=/admin/dispatch/technicians");
  }

  if (permissions.user.role !== "owner") {
    redirect("/admin");
  }

  const params = await searchParams;
  let techniciansData: Awaited<ReturnType<typeof listDispatchTechnicians>> = {
    technicians: [],
    ready: true,
    error: "",
  };
  let discoveredNames: string[] = [];
  let loadError = "";

  try {
    techniciansData = await listDispatchTechnicians();
  } catch (error) {
    loadError = error instanceof Error ? error.message : "Could not load Dispatch technicians.";
  }

  try {
    const [leads, manualJobs] = await Promise.all([
      listSupabaseLeads(500),
      listManualDispatchJobs(500),
    ]);
    discoveredNames = await getCrmTechnicianNames([
      ...leads.map((lead) => lead.assigned_technician),
      ...manualJobs.map((job) => job.assigned_technician),
    ]);
  } catch {
    discoveredNames = [];
  }

  const configuredNames = new Set(techniciansData.technicians.map((technician) => technician.name.toLowerCase()));
  const discoveredOnly = discoveredNames.filter((name) => !configuredNames.has(name.toLowerCase()));
  const notice = getNotice(params?.notice);
  const formError = getError(params?.error);

  return (
    <main className="min-h-screen bg-slate-50 text-foreground">
      <header className="border-b border-border bg-white">
        <div className="container-shell flex flex-wrap items-end justify-between gap-4 py-8">
          <div>
            <Link href="/admin/dispatch" className="text-sm font-bold text-muted hover:text-primary">Back to Dispatch</Link>
            <h1 className="mt-2 text-3xl font-black tracking-tight text-primary">Dispatch technicians</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
              This owner-only list controls who appears in the Dispatch schedule and technician filters. Dispatcher accounts are not added automatically.
            </p>
          </div>
          <Link href="/admin/dispatch" className="rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground">Dispatch</Link>
        </div>
      </header>

      <section className="container-shell py-8">
        {notice ? <div className="mb-5 rounded-2xl border border-emerald-500/25 bg-emerald-50 p-5 text-sm font-bold text-emerald-800">{notice}</div> : null}
        {formError ? <div className="mb-5 rounded-2xl border border-red-500/25 bg-red-50 p-5 text-sm font-bold text-red-700">{formError}</div> : null}
        {loadError ? <div className="mb-5 rounded-2xl border border-red-500/25 bg-red-50 p-5 text-sm font-bold text-red-700">{loadError}</div> : null}

        {!techniciansData.ready ? (
          <section className="mb-6 rounded-2xl border border-amber-500/25 bg-amber-50 p-5 text-sm leading-6 text-amber-900">
            <p className="font-black">Dispatch technicians table is not ready.</p>
            <p className="mt-2">Run this SQL in Supabase once, then refresh this page.</p>
            <pre className="mt-4 max-h-80 overflow-auto rounded-xl bg-white p-4 text-xs leading-6 text-foreground">{dispatchTechniciansTableSql}</pre>
          </section>
        ) : null}

        <section className="rounded-2xl border border-border bg-white p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted">Owner settings</p>
          <h2 className="mt-1 text-2xl font-black text-primary">Add technician</h2>
          <p className="mt-2 text-sm leading-6 text-muted">Use the exact technician name shown in Housecall Pro. You can add a detected name below or type one manually.</p>
          <form action={addDispatchTechnicianAction} className="mt-5 flex flex-wrap gap-3">
            <input name="name" list="dispatch-technician-suggestions" placeholder="Dmytro Honcharenko" className="min-w-72 flex-1 rounded-xl border border-border px-4 py-3 text-sm font-semibold text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" />
            <datalist id="dispatch-technician-suggestions">
              {discoveredNames.map((name) => <option key={name} value={name} />)}
            </datalist>
            <button type="submit" className="rounded-xl bg-primary px-5 py-3 text-sm font-black text-primary-foreground">Add to Dispatch</button>
          </form>
        </section>

        <section className="mt-6 rounded-2xl border border-border bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted">Included names</p>
              <h2 className="mt-1 text-2xl font-black text-primary">Dispatch list</h2>
            </div>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-black text-muted">{techniciansData.technicians.filter((technician) => technician.is_active).length} active</span>
          </div>

          <div className="mt-5 grid gap-3">
            {techniciansData.technicians.length ? techniciansData.technicians.map((technician) => (
              <div key={technician.id} className="rounded-xl border border-border p-4">
                <form action={updateDispatchTechnicianAction} className="flex flex-wrap items-end gap-3">
                  <input type="hidden" name="id" value={technician.id} />
                  <label className="grid min-w-64 flex-1 gap-1 text-xs font-black uppercase tracking-wide text-muted">
                    Technician name
                    <input name="name" defaultValue={technician.name} className="rounded-lg border border-border px-3 py-2.5 text-sm font-bold text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" />
                  </label>
                  <label className="flex items-center gap-2 pb-2 text-sm font-bold text-primary">
                    <input type="checkbox" name="isActive" defaultChecked={technician.is_active} className="h-4 w-4 accent-primary" />
                    Show in Dispatch
                  </label>
                  <button type="submit" className="rounded-lg bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground">Save</button>
                </form>
                <form action={deleteDispatchTechnicianAction} className="mt-2">
                  <input type="hidden" name="id" value={technician.id} />
                  <button type="submit" className="text-sm font-bold text-red-700 hover:underline">Remove from list</button>
                </form>
              </div>
            )) : <p className="rounded-xl border border-dashed border-border p-5 text-sm text-muted">No technicians configured yet.</p>}
          </div>
        </section>

        {discoveredOnly.length ? (
          <section className="mt-6 rounded-2xl border border-sky-500/25 bg-sky-50 p-5">
            <h2 className="text-lg font-black text-sky-950">Detected in current data</h2>
            <p className="mt-1 text-sm text-sky-900">These names are present in HCP/Dispatch data but are not in the owner list.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {discoveredOnly.map((name) => (
                <form key={name} action={addDispatchTechnicianAction}>
                  <input type="hidden" name="name" value={name} />
                  <button type="submit" className="rounded-full border border-sky-300 bg-white px-4 py-2 text-sm font-bold text-sky-900 hover:bg-sky-100">+ {name}</button>
                </form>
              ))}
            </div>
          </section>
        ) : null}
      </section>
    </main>
  );
}
