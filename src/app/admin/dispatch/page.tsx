import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminGlobalSearch } from "@/components/admin/admin-global-search";
import { DispatchMap } from "@/components/admin/dispatch-map";
import { DispatchNoteDialog } from "@/components/admin/dispatch-note-dialog";
import { ManualDispatchJobDialog } from "@/components/admin/manual-dispatch-job-dialog";
import { RefreshDispatchButton } from "@/components/admin/refresh-dispatch-button";
import { SyncHcpButton } from "@/components/admin/sync-hcp-button";
import { getCurrentAdminPermissions } from "@/lib/admin-auth";
import { getCrmTechnicianNames } from "@/lib/crm-technicians";
import { getDispatchTechnicianColor } from "@/lib/dispatch-technician-colors";
import { listSupabaseLeads, type LeadRecord } from "@/lib/supabase-leads";
import CallRecordingDialog from "./call-recording-dialog";
import { listManualDispatchJobs, type ManualDispatchJobRecord } from "@/lib/supabase-dispatch-jobs";
import { listDispatchTechnicians } from "@/lib/supabase-dispatch-technicians";
import { listDispatchNotes, type DispatchNoteRecord } from "@/lib/supabase-dispatch-notes";
import { listServiceZipCodes } from "@/lib/supabase-service-zip-codes";

export const dynamic = "force-dynamic";

function getTodayDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function getMapsSearchUrl(address: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

type DispatchScheduleStop = {
  id: string;
  technician: string;
  name: string;
  address: string;
  start: string | null;
  end: string | null;
  source: "hcp" | "manual";
  lead?: LeadRecord;
  manualJob?: ManualDispatchJobRecord;
};

function getRouteUrl(addresses: string[]) {
  const routeAddresses = addresses.map((address) => address.trim()).filter(Boolean).slice(0, 10);

  if (!routeAddresses.length) {
    return "";
  }

  const params = new URLSearchParams({
    api: "1",
    travelmode: "driving",
    destination: routeAddresses[routeAddresses.length - 1],
  });

  if (routeAddresses.length > 1) {
    params.set("waypoints", routeAddresses.slice(0, -1).join("|"));
  }

  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

function formatTime(value: string | null | undefined) {
  if (!value) {
    return "Time not set";
  }

  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/New_York",
  }).format(new Date(value));
}

function formatCompactTime(value: string) {
  return formatTime(value).replace(":00", "");
}

function formatCompactWindow(start: string | null, end: string | null) {
  if (!start) return "Time not set";

  const from = formatCompactTime(start);
  if (!end) return from;

  const to = formatCompactTime(end);
  const fromMeridiem = from.slice(-2);
  const toMeridiem = to.slice(-2);

  return fromMeridiem === toMeridiem
    ? `${from.slice(0, -3)}–${to}`
    : `${from}–${to}`;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "full",
    timeZone: "America/New_York",
  }).format(new Date(`${value}T12:00:00-05:00`));
}

function getDateParam(value: string | string[] | undefined) {
  const date = Array.isArray(value) ? value[0] : value;
  const today = getTodayDate();

  return date && /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= today ? date : today;
}

function getTechParams(value: string | string[] | undefined) {
  const values = Array.isArray(value) ? value : value ? [value] : [];

  return Array.from(new Set(values.flatMap((item) => item.split(",")).map((item) => item.trim()).filter(Boolean)));
}

function getTechName(lead: LeadRecord) {
  return lead.assigned_technician?.trim() || "Unassigned";
}

function isInactiveDispatchLead(lead: LeadRecord) {
  const pipelineStage = lead.pipeline_stage?.toLowerCase().trim();
  const status = lead.status?.toLowerCase().trim();

  return (
    lead.pipeline_archived === true ||
    pipelineStage === "completed" ||
    pipelineStage === "closed_no_repair" ||
    status === "completed" ||
    status === "cancelled" ||
    status === "canceled"
  );
}

function getScheduleTimestamp(value: string | null | undefined) {
  if (!value) {
    return Number.MAX_SAFE_INTEGER;
  }

  const timestamp = new Date(value).getTime();
  return Number.isNaN(timestamp) ? Number.MAX_SAFE_INTEGER : timestamp;
}

export default async function DispatchPage({
  searchParams,
}: {
  searchParams?: Promise<{ date?: string | string[]; tech?: string | string[] }>;
}) {
  const permissions = await getCurrentAdminPermissions();

  if (!permissions.user) {
    redirect("/admin/leads/login?returnTo=/admin/dispatch");
  }

  const params = await searchParams;
  const selectedDate = getDateParam(params?.date);
  const selectedTechnicians = getTechParams(params?.tech);
  const selectedTechnician = selectedTechnicians.length === 1 ? selectedTechnicians[0] : "";
  let leads: LeadRecord[] = [];
  let manualJobs: ManualDispatchJobRecord[] = [];
  let allowedZipCodes: string[] = [];
  let zipCodesReady = false;
  let dispatchNotes: DispatchNoteRecord[] = [];
  let notesReady = true;
  let error = "";

  try {
    [leads, manualJobs] = await Promise.all([
      listSupabaseLeads(500),
      listManualDispatchJobs(500),
    ]);
  } catch (caught) {
    error = caught instanceof Error ? caught.message : "Could not load dispatch data.";
  }

  try {
    const zipData = await listServiceZipCodes(500);
    zipCodesReady = zipData.ready;
    allowedZipCodes = zipData.zipCodes
      .filter((zipCode) => zipCode.is_active)
      .map((zipCode) => zipCode.zip_code);
  } catch {
    zipCodesReady = false;
  }

  try {
    const notesData = await listDispatchNotes(selectedDate);
    notesReady = notesData.ready;
    dispatchNotes = notesData.notes.filter((note) => !selectedTechnicians.length || selectedTechnicians.includes(note.technician));
  } catch {
    notesReady = false;
  }

  const hcpLeads = leads
    .filter((lead) =>
      lead.housecall_pro_job_id ||
      lead.lead_source?.toLowerCase().includes("housecall pro") ||
      lead.pipeline_stage === "scheduled",
    )
    .filter((lead) => !isInactiveDispatchLead(lead))
    .filter((lead) => !selectedTechnicians.length || selectedTechnicians.includes(getTechName(lead)));
  const scheduledLeads = hcpLeads
    .filter((lead) => (lead.scheduled_date || lead.scheduled_start?.slice(0, 10)) === selectedDate)
    .sort((left, right) => (left.scheduled_start || "9999").localeCompare(right.scheduled_start || "9999"));
  const unscheduledLeads = hcpLeads
    .filter((lead) => !lead.scheduled_date && !lead.scheduled_start)
    .sort((left, right) => left.name.localeCompare(right.name));
  const selectedManualJobs = manualJobs
    .filter((job) => job.service_date === selectedDate)
    .filter((job) => !selectedTechnicians.length || selectedTechnicians.includes(job.assigned_technician))
    .sort((left, right) => left.scheduled_start.localeCompare(right.scheduled_start));
  const discoveredTechnicians = await getCrmTechnicianNames([
    ...leads.map((lead) => lead.assigned_technician),
    ...manualJobs.map((job) => job.assigned_technician),
  ]);
  let configuredTechnicians: Awaited<ReturnType<typeof listDispatchTechnicians>> = {
    technicians: [],
    ready: false,
    error: "",
  };

  try {
    configuredTechnicians = await listDispatchTechnicians();
  } catch {
    // Keep the dispatch page usable before the owner list is configured.
  }

  const hasOwnerDispatchList = configuredTechnicians.ready && configuredTechnicians.technicians.length > 0;
  const technicians = hasOwnerDispatchList
    ? configuredTechnicians.technicians.filter((technician) => technician.is_active).map((technician) => technician.name)
    : discoveredTechnicians;
  const scheduledStops = [
    ...scheduledLeads.map<DispatchScheduleStop>((lead) => ({
      id: lead.id,
      technician: getTechName(lead),
      name: lead.name,
      address: lead.service_address,
      start: lead.scheduled_start ?? null,
      end: lead.scheduled_end ?? null,
      source: "hcp",
      lead,
    })),
    ...selectedManualJobs.map<DispatchScheduleStop>((job) => ({
      id: job.id,
      technician: job.assigned_technician,
      name: job.name,
      address: job.service_address,
      start: job.scheduled_start,
      end: job.scheduled_end,
      source: "manual",
      manualJob: job,
    })),
  ].sort((left, right) => getScheduleTimestamp(left.start) - getScheduleTimestamp(right.start));
  const grouped = scheduledStops.reduce((groups, stop) => {
      groups.set(stop.technician, [...(groups.get(stop.technician) ?? []), stop]);
      return groups;
    }, new Map<string, DispatchScheduleStop[]>());

  for (const note of dispatchNotes) {
    if (!grouped.has(note.technician)) {
      grouped.set(note.technician, []);
    }
  }
  const groupedColumns = Array.from(grouped.entries());
  const notesByTechnician = new Map<string, DispatchNoteRecord[]>();

  for (const note of dispatchNotes) {
    notesByTechnician.set(note.technician, [...(notesByTechnician.get(note.technician) ?? []), note]);
  }
  const stopNumbers = new Map<string, number>();
  const stopCounts = new Map<string, number>();

  for (const stop of scheduledStops) {
    const nextNumber = (stopCounts.get(stop.technician) || 0) + 1;
    stopCounts.set(stop.technician, nextNumber);
    stopNumbers.set(stop.id, nextNumber);
  }
  const mapJobs = [
    ...scheduledStops.map((stop) => {
      const technician = stop.technician;
      const color = getDispatchTechnicianColor(technician, technicians);
      const markerColor = stop.source === "manual" ? "#7e22ce" : color.markerColor;
      const markerIcon = stop.source === "manual"
        ? "https://maps.google.com/mapfiles/ms/icons/purple-dot.png"
        : color.markerIcon;

      return {
        id: stop.id,
        name: stop.name,
        address: stop.address,
        technician,
        time: formatCompactWindow(stop.start, stop.end),
        source: stop.source,
        sequence: stopNumbers.get(stop.id),
        sortKey: getScheduleTimestamp(stop.start),
        markerIcon,
        markerColor,
      };
    }),
  ];

  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-white">
        <div className="container-shell flex flex-wrap items-center justify-between gap-4 py-5">
          <div>
            <Link href="/admin/pipeline" className="text-xs font-bold uppercase tracking-[0.2em] text-primary/70">
              DAPL Pipeline
            </Link>
            <h1 className="mt-2 text-3xl font-black tracking-tight text-primary">Dispatch map</h1>
            <p className="mt-2 max-w-2xl text-sm font-semibold leading-6 text-muted">
              HCP Scheduled jobs and Bozman Fix appointments shown on the map. This shows planned work locations, not live GPS.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <AdminGlobalSearch compact />
            {permissions.user.role === "owner" ? (
              <Link href="/admin/dispatch/technicians" className="rounded-full border border-primary/20 bg-white px-4 py-2.5 text-sm font-bold text-primary hover:bg-primary/5">
                Manage technicians
              </Link>
            ) : null}
            <ManualDispatchJobDialog
              selectedDate={selectedDate}
              selectedTechnician={selectedTechnician}
              technicians={technicians}
            />
            <Link href="/admin/pipeline" className="rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground hover:bg-primary/90">
              Pipeline
            </Link>
          </div>
        </div>
      </header>

      <section className="container-shell py-8">
        <form className="flex flex-wrap items-end gap-3 rounded-2xl border border-border bg-white p-4 shadow-sm">
          <label className="grid gap-1 text-xs font-black uppercase tracking-wide text-muted">
            Date
            <input type="date" name="date" min={getTodayDate()} defaultValue={selectedDate} className="rounded-xl border border-border px-3 py-2 text-sm font-bold text-primary" />
          </label>
          <fieldset className="grid min-w-72 gap-1 text-xs font-black uppercase tracking-wide text-muted">
            <legend>Technicians</legend>
            <div className="flex max-h-24 flex-wrap gap-2 overflow-y-auto rounded-xl border border-border bg-white p-2 normal-case tracking-normal">
              {technicians.map((technician) => (
                <label key={technician} className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-bold text-primary hover:bg-slate-50">
                  <input type="checkbox" name="tech" value={technician} defaultChecked={selectedTechnicians.includes(technician)} className="h-4 w-4 accent-primary" />
                  {technician}
                </label>
              ))}
            </div>
          </fieldset>
          <button type="submit" className="rounded-xl bg-primary px-5 py-2.5 text-sm font-black text-primary-foreground">Show schedule</button>
          <SyncHcpButton />
          <RefreshDispatchButton />
          <span className="text-sm font-bold text-muted">{formatDate(selectedDate)} · {scheduledLeads.length + selectedManualJobs.length} scheduled · {unscheduledLeads.length} without date</span>
        </form>

        {error ? <div className="mt-5 rounded-2xl border border-accent/25 bg-accent/5 p-5 text-sm font-bold text-accent">{error}</div> : null}
        {!notesReady ? <div className="mt-5 rounded-2xl border border-amber-500/25 bg-amber-50 p-4 text-sm font-bold text-amber-900">Run <code className="rounded bg-white px-1.5 py-0.5">supabase/dispatch-notes.sql</code> once in Supabase to enable dispatcher notes.</div> : null}

        <section className="mt-6 rounded-2xl border border-border bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-end justify-between gap-2 border-b border-border pb-3">
            <div>
              <h2 className="text-xl font-black text-primary">Daily schedule</h2>
              <p className="mt-1 text-xs font-bold text-muted">Only technicians selected above are shown as columns. Jobs are ordered by appointment time.</p>
            </div>
            <span className="text-xs font-black uppercase tracking-wide text-muted">{groupedColumns.length} technician columns</span>
          </div>
          <div className="mt-4 flex items-start gap-4 overflow-x-auto pb-2">
            {groupedColumns.map(([technician, technicianStops]) => {
              const routeUrl = getRouteUrl(technicianStops.map((stop) => stop.address));
              const color = getDispatchTechnicianColor(technician, technicians);
              const technicianNotes = notesByTechnician.get(technician) ?? [];

              return (
                <section key={technician} style={{ borderTop: "4px solid " + color.markerColor }} className={`w-[320px] shrink-0 rounded-2xl border p-3 shadow-sm ${color.section}`}>
                  <div className={`flex items-center justify-between gap-2 border-b pb-2 ${color.section.split(" ")[0]}`}>
                    <div>
                      <h2 className={`text-base font-black ${color.heading}`}>{technician}</h2>
                      <p className={`mt-1 text-[11px] font-bold ${color.muted}`}>{technicianStops.length} planned stop{technicianStops.length === 1 ? "" : "s"}</p>
                    </div>
                    {routeUrl ? <a href={routeUrl} target="_blank" rel="noreferrer" className="rounded-full bg-primary px-3 py-1.5 text-[11px] font-black text-primary-foreground">Open route</a> : null}
                  </div>
                  <div className="mt-3 grid max-h-[712px] gap-2 overflow-y-auto pr-1">
                    {technicianNotes.map((note) => (
                      <article key={note.id} className={`rounded-xl border p-3 ${note.priority === "important" ? "border-red-300 bg-red-50" : "border-amber-300 bg-amber-50"}`}>
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <span className={note.priority === "important" ? "text-red-700" : "text-amber-700"}>⚠</span>
                            <p className={`text-xs font-black uppercase tracking-wide ${note.priority === "important" ? "text-red-800" : "text-amber-800"}`}>{note.priority === "important" ? "Important note" : "Dispatcher note"}</p>
                          </div>
                          <div className="flex shrink-0 gap-1">
                            <DispatchNoteDialog selectedDate={selectedDate} technician={technician} selectedTechnicians={selectedTechnicians} note={note} />
                          </div>
                        </div>
                        <p className={`mt-2 whitespace-pre-wrap break-words text-sm font-bold ${note.priority === "important" ? "text-red-950" : "text-amber-950"}`}>{note.note}</p>
                      </article>
                    ))}
                    {!notesReady ? (
                      <p className="rounded-xl border border-dashed border-amber-300 bg-amber-50 p-3 text-xs font-bold text-amber-800">Run dispatch-notes.sql once to enable dispatcher notes.</p>
                    ) : null}
                    <div className="flex justify-end">
                      <DispatchNoteDialog selectedDate={selectedDate} technician={technician} selectedTechnicians={selectedTechnicians} />
                    </div>
                    {technicianStops.map((stop, index) => (
                      <article key={stop.id} className={`h-[136px] overflow-hidden rounded-xl border p-3 ${stop.source === "manual" ? "border-violet-300 bg-violet-50" : color.card}`}>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex min-w-0 items-center gap-1.5">
                              <p className={`min-w-0 truncate text-sm font-black ${stop.source === "manual" ? "text-violet-950" : color.heading}`}>{stopNumbers.get(stop.id) || index + 1}. {stop.name}</p>
                              {stop.source === "manual" ? <span className="shrink-0 rounded-full bg-violet-200 px-1.5 py-0.5 text-[0.55rem] font-black uppercase text-violet-900">Bozman Fix</span> : null}
                            </div>
                            <p className={`mt-0.5 text-[11px] font-bold ${stop.source === "manual" ? "text-violet-800" : "text-muted"}`}>{formatTime(stop.start)}{stop.end ? ` – ${formatTime(stop.end)}` : ""}</p>
                          </div>
                          {stop.lead ? <Link href={`/admin/leads/${stop.lead.id}`} className="text-[11px] font-black text-primary underline-offset-4 hover:underline">Open</Link> : null}
                        </div>
                        <p className="mt-2 truncate text-xs font-bold text-foreground">{stop.address}</p>
                        <a href={getMapsSearchUrl(stop.address)} target="_blank" rel="noreferrer" className={`mt-1 inline-block whitespace-nowrap text-[11px] font-black underline-offset-4 hover:underline ${stop.source === "manual" ? "text-violet-800" : "text-primary"}`}>Open address in Google Maps</a>
                        {stop.manualJob ? (
                          <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-violet-200 pt-2">
                            <ManualDispatchJobDialog selectedDate={selectedDate} selectedTechnician={technician} technicians={technicians} job={stop.manualJob} />
                          </div>
                        ) : null}
                      </article>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        </section>

        <div className="mt-6">
          <DispatchMap
            apiKey={process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim()}
            maxMarkers={scheduledStops.length}
            allowedZipCodes={allowedZipCodes}
            zipCodesReady={zipCodesReady}
            jobs={mapJobs}
            toolbarAction={permissions.canReviewCallIntake
              ? <CallRecordingDialog jobs={mapJobs} dispatchDate={selectedDate} mapsApiKey={process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim()} /> : undefined}
          />
        </div>

      </section>
    </main>
  );
}
