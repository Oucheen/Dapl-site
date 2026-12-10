import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminGlobalSearch } from "@/components/admin/admin-global-search";
import { DispatchMap } from "@/components/admin/dispatch-map";
import { ManualDispatchJobDialog } from "@/components/admin/manual-dispatch-job-dialog";
import { RefreshDispatchButton } from "@/components/admin/refresh-dispatch-button";
import { getCurrentAdminPermissions } from "@/lib/admin-auth";
import { getCrmTechnicianNames } from "@/lib/crm-technicians";
import { getDispatchTechnicianColor } from "@/lib/dispatch-technician-colors";
import { listSupabaseLeads, type LeadRecord } from "@/lib/supabase-leads";
import { listManualDispatchJobs, type ManualDispatchJobRecord } from "@/lib/supabase-dispatch-jobs";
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
  const technicians = await getCrmTechnicianNames([
    ...leads.map((lead) => lead.assigned_technician),
    ...manualJobs.map((job) => job.assigned_technician),
  ]);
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
        time: stop.start ? formatTime(stop.start) : "Time not set",
        source: stop.source,
        sequence: stopNumbers.get(stop.id),
        sortKey: getScheduleTimestamp(stop.start),
        markerIcon,
        markerColor,
      };
    }),
    ...unscheduledLeads.map((lead) => {
      const technician = getTechName(lead);
      const color = getDispatchTechnicianColor(technician, technicians);

      return {
        id: lead.id,
        name: lead.name,
        address: lead.service_address,
        technician,
        time: "Time not set",
        source: "hcp" as const,
        sortKey: Number.MAX_SAFE_INTEGER,
        markerIcon: color.markerIcon,
        markerColor: color.markerColor,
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
          <RefreshDispatchButton />
          <span className="text-sm font-bold text-muted">{formatDate(selectedDate)} · {scheduledLeads.length + selectedManualJobs.length} scheduled · {unscheduledLeads.length} without date</span>
        </form>

        {error ? <div className="mt-5 rounded-2xl border border-accent/25 bg-accent/5 p-5 text-sm font-bold text-accent">{error}</div> : null}

        <div className="mt-6">
          <DispatchMap
            apiKey={process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim()}
            maxMarkers={2}
            maxMarkersPerTechnician={selectedTechnicians.length ? 10 : undefined}
            allowedZipCodes={allowedZipCodes}
            zipCodesReady={zipCodesReady}
            jobs={mapJobs}
          />
        </div>

      </section>
    </main>
  );
}
