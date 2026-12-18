import { hcpRequest } from "@/lib/housecall-voice-dispatch";
import {
  listSupabaseLeads,
  saveLeadToSupabase,
  updateSupabaseLead,
  type LeadRecord,
} from "@/lib/supabase-leads";
import type { PipelineStage } from "@/lib/pipeline-stages";

type JsonRecord = Record<string, unknown>;

type HcpJob = JsonRecord & {
  id?: unknown;
  schedule?: unknown;
  customer?: unknown;
  address?: unknown;
};

type ParsedHcpJob = {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  appliance: string;
  start: string;
  end: string;
  date: string;
  appointmentId: string;
  technician: string;
  status: "active" | "completed" | "cancelled";
};

export type HousecallProSyncResult = {
  checked: number;
  created: number;
  updated: number;
  skipped: number;
  errors: string[];
  window: { from: string; to: string };
};

const HCP_SOURCE = "Housecall Pro";
const SYNC_DAYS_AHEAD = 45;

function asRecord(value: unknown): JsonRecord {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as JsonRecord
    : {};
}

function text(value: unknown) {
  return typeof value === "string" || typeof value === "number"
    ? String(value).trim()
    : "";
}

function firstText(...values: unknown[]) {
  return values.map(text).find(Boolean) || "";
}

function nested(record: JsonRecord, ...keys: string[]) {
  for (const key of keys) {
    const actualKey = Object.keys(record).find((candidate) => candidate.toLowerCase() === key.toLowerCase());
    if (actualKey) return record[actualKey];
  }
  return undefined;
}

function nestedRecord(record: JsonRecord, ...keys: string[]) {
  return asRecord(nested(record, ...keys));
}

function personName(value: unknown) {
  const person = asRecord(value);
  return firstText(
    nested(person, "name", "full_name", "fullName"),
    [
      firstText(nested(person, "first_name", "firstName")),
      firstText(nested(person, "last_name", "lastName")),
    ].filter(Boolean).join(" "),
  );
}

function getEasternDate(value: string) {
  if (!value) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
}

function normalizeDateTime(value: unknown) {
  const raw = text(value);
  if (!raw) return "";
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}

function getWindow() {
  const now = new Date();
  const from = new Date(now);
  from.setHours(0, 0, 0, 0);
  const to = new Date(from);
  to.setDate(to.getDate() + SYNC_DAYS_AHEAD);
  return { from: from.toISOString(), to: to.toISOString() };
}

function getTechnician(job: HcpJob) {
  const schedule = nestedRecord(job, "schedule", "appointment", "appointment_schedule");
  const candidates = [
    nested(job, "assigned_employee", "assignedEmployee", "employee", "technician", "assigned_pro", "assignedPro"),
    nested(job, "assigned_employees", "assignedEmployees", "employees", "pros"),
    nested(schedule, "assigned_employee", "assignedEmployee", "employee", "technician", "assigned_pro", "assignedPro"),
  ];

  for (const candidate of candidates) {
    if (Array.isArray(candidate)) {
      const names = candidate.map(personName).filter(Boolean);
      if (names.length) return names.join(", ");
    }

    const name = personName(candidate);
    if (name) return name;
  }

  return firstText(
    nested(job, "technician_name", "technicianName", "assigned_employee_name", "assignedEmployeeName", "pro_name", "proName"),
    nested(schedule, "technician_name", "technicianName", "assigned_employee_name", "assignedEmployeeName", "pro_name", "proName"),
  );
}

function parseJob(job: HcpJob): ParsedHcpJob | null {
  const id = firstText(job.id, nested(job, "job_id", "jobId"));
  if (!id) return null;

  const customer = nestedRecord(job, "customer", "client");
  const address = nestedRecord(job, "address", "service_address", "serviceAddress");
  const schedule = nestedRecord(job, "schedule", "appointment", "appointment_schedule");
  const start = normalizeDateTime(nested(schedule, "scheduled_start", "scheduledStart", "start", "start_time", "startTime"));
  const end = normalizeDateTime(nested(schedule, "scheduled_end", "scheduledEnd", "end", "end_time", "endTime"));
  const street = firstText(nested(address, "street", "address", "line1", "addressLine1"));
  const city = firstText(nested(address, "city"));
  const state = firstText(nested(address, "state", "stateCode", "province"));
  const zip = firstText(nested(address, "zip", "zipCode", "postalCode", "postal_code"));
  const rawStatus = firstText(nested(job, "work_status", "workStatus", "job_status", "jobStatus", "status")).toLowerCase();

  return {
    id,
    name: firstText(personName(customer), nested(job, "customer_name", "customerName"), "Housecall Pro customer"),
    phone: firstText(nested(customer, "mobile_number", "mobileNumber", "phone", "home_number", "homeNumber", "work_number", "workNumber"), nested(job, "phone", "phone_number", "phoneNumber")),
    email: firstText(nested(customer, "email", "email_address", "emailAddress"), nested(job, "email", "email_address", "emailAddress")),
    address: [street, city, state, zip].filter(Boolean).join(", "),
    appliance: firstText(nested(job, "job_type", "jobType", "service_type", "serviceType", "category", "description", "name")),
    start,
    end,
    date: getEasternDate(start),
    appointmentId: firstText(nested(schedule, "id", "appointment_id", "appointmentId"), nested(job, "appointment_id", "appointmentId")),
    technician: getTechnician(job),
    status: /cancel|void|discard/i.test(rawStatus)
      ? "cancelled"
      : /complete|closed/i.test(rawStatus)
        ? "completed"
        : "active",
  };
}

function stageForJob(job: ParsedHcpJob, existing?: LeadRecord): PipelineStage {
  if (job.status === "completed") return "completed";
  if (job.status === "cancelled") return "closed_no_repair";

  const current = existing?.pipeline_stage;
  if (["approved", "parts_ordered", "parts_received"].includes(current || "")) {
    return "repair_scheduled";
  }

  return job.date ? "scheduled" : current || "new_lead";
}

function normalizePhone(value: string) {
  return value.replace(/\D/g, "").slice(-10);
}

async function fetchJobs(window: { from: string; to: string }) {
  const jobs: HcpJob[] = [];

  for (let page = 1; page <= 10; page += 1) {
    const query = new URLSearchParams({
      scheduled_start_min: window.from,
      scheduled_start_max: window.to,
      page: String(page),
      page_size: "100",
    });
    const response = await hcpRequest("/jobs?" + query);
    if (!response.ok) {
      const details = await response.text();
      throw new Error(`Housecall Pro jobs sync failed: ${response.status} ${details}`);
    }

    const result = asRecord(await response.json());
    const pageJobs = Array.isArray(result.jobs) ? result.jobs.map(asRecord) : [];
    jobs.push(...pageJobs);

    const totalPages = Number(result.total_pages ?? result.totalPages ?? page);
    if (pageJobs.length < 100 || page >= totalPages) break;
  }

  return jobs;
}

export async function syncHousecallProJobs(): Promise<HousecallProSyncResult> {
  const window = getWindow();
  const [jobs, leads] = await Promise.all([
    fetchJobs(window),
    listSupabaseLeads(1000),
  ]);
  const byJobId = new Map(leads.filter((lead) => lead.housecall_pro_job_id).map((lead) => [lead.housecall_pro_job_id!, lead]));
  const byPhone = new Map<string, LeadRecord[]>();

  for (const lead of leads) {
    const key = normalizePhone(lead.phone);
    if (!key) continue;
    byPhone.set(key, [...(byPhone.get(key) ?? []), lead]);
  }

  const result: HousecallProSyncResult = { checked: jobs.length, created: 0, updated: 0, skipped: 0, errors: [], window };

  for (const rawJob of jobs) {
    const job = parseJob(rawJob);
    if (!job) {
      result.skipped += 1;
      continue;
    }

    try {
      const phoneMatch = job.phone ? byPhone.get(normalizePhone(job.phone)) ?? [] : [];
      const existing = byJobId.get(job.id) ?? (phoneMatch.length === 1 && !phoneMatch[0].housecall_pro_job_id ? phoneMatch[0] : undefined);
      const stage = stageForJob(job, existing);
      const status = job.status === "completed"
        ? "completed"
        : job.status === "cancelled"
          ? "cancelled"
          : existing?.status === "completed" || existing?.status === "cancelled"
            ? "new"
            : existing?.status || "new";

      if (existing) {
        await updateSupabaseLead(existing.id, {
          status,
          adminNotes: existing.admin_notes ?? "",
          ...(job.name ? { name: job.name } : {}),
          ...(job.phone ? { phone: job.phone } : {}),
          ...(job.email ? { email: job.email } : {}),
          ...(job.address ? { serviceAddress: job.address } : {}),
          ...(job.appliance ? { appliance: job.appliance } : {}),
          ...(job.technician ? { assignedTechnician: job.technician } : {}),
          housecallProJobId: job.id,
          ...(job.appointmentId ? { housecallProAppointmentId: job.appointmentId } : {}),
          scheduledDate: job.date || "",
          scheduledStart: job.start || "",
          scheduledEnd: job.end || "",
          pipelineStage: stage,
        });
        result.updated += 1;
        continue;
      }

      const saved = await saveLeadToSupabase({
        name: job.name,
        phone: job.phone,
        email: job.email,
        address: job.address || "Address pending - Housecall Pro job",
        appliance: job.appliance,
        promoCode: "",
        leadSource: HCP_SOURCE,
        preferredDate: "",
        message: `Housecall Pro reconciliation sync for Job ${job.id}`,
        housecallProJobId: job.id,
        housecallProAppointmentId: job.appointmentId || undefined,
        scheduledDate: job.date || undefined,
        scheduledStart: job.start || undefined,
        scheduledEnd: job.end || undefined,
        assignedTechnician: job.technician || undefined,
        pipelineStage: stage,
      });

      if (!saved.saved) {
        const saveError = "error" in saved ? saved.error : undefined;
        throw saveError instanceof Error ? saveError : new Error("Supabase did not save the job.");
      }
      result.created += 1;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown job sync error";
      result.errors.push(`${job.id}: ${message}`);
      console.error("[housecall-pro-sync] job failed", { jobId: job.id, message });
    }
  }

  return result;
}
