import { toManualRecordTimestamp } from "@/lib/supabase-leads";
import { listInvoices } from "@/lib/supabase-invoices";
import { listManualDispatchJobs } from "@/lib/supabase-dispatch-jobs";
import type { Fields } from "@/lib/housecall-voice";

export async function hcpRequest(path: string, body?: object) {
  const key = process.env.HOUSECALL_PRO_API_KEY;
  if (!key) throw new Error("Housecall Pro API key is not configured.");
  return fetch("https://api.housecallpro.com" + path, {
    method: body ? "POST" : "GET",
    headers: { Authorization: "Token " + key, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
}

export type HcpOption = { id: string; label: string };
export type HcpCustomer = HcpOption & { addresses: HcpOption[] };

type Address = { id: string; street: string; street_line_2?: string; city: string; state: string; zip: string };
type Person = { id: string; first_name: string; last_name: string };
const personName = (person: Person) => [person.first_name, person.last_name].filter(Boolean).join(" ");

export async function findHcpCustomers(search: string): Promise<HcpCustomer[]> {
  const response = await hcpRequest("/customers?" + new URLSearchParams({ q: search, page_size: "25" }));
  if (!response.ok) throw new Error("Could not search Housecall Pro customers.");
  const { customers } = await response.json() as {
    customers: (Person & { addresses?: Address[]; mobile_number?: string; home_number?: string })[];
  };
  return customers.map((customer) => ({
    id: customer.id,
    label: [personName(customer), customer.mobile_number || customer.home_number].filter(Boolean).join(" · "),
    addresses: (customer.addresses ?? []).map((address) => ({
      id: address.id,
      label: [address.street, address.street_line_2, address.city, address.state, address.zip].filter(Boolean).join(", "),
    })),
  }));
}

export async function listHcpEmployees(): Promise<HcpOption[]> {
  const list: HcpOption[] = [];
  for (let page = 1; page <= 10; page++) {
    const response = await hcpRequest("/employees?" + new URLSearchParams({ page: String(page), page_size: "100" }));
    if (!response.ok) throw new Error("Could not load Housecall Pro employees.");
    const { employees, total_pages } = await response.json() as {
      employees: (Person & { is_active?: boolean })[]; total_pages?: number;
    };
    list.push(...employees.filter((employee) => employee.is_active !== false)
      .map((employee) => ({ id: employee.id, label: personName(employee) })));
    if (page >= (total_pages ?? Infinity) || employees.length < 100) return list;
  }
  throw new Error("The Housecall Pro employee list exceeds the lookup limit.");
}

function minutes(value: string) {
  const match = /^(\d{1,2}):(\d{2})(?::\d{2})?(?:\s*([AP]M))?$/i.exec(value.trim());
  if (!match) return NaN;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (minute > 59 || hour > (match[3] ? 12 : 23) || (match[3] && hour === 0)) return NaN;
  return (match[3] ? hour % 12 + (match[3].toUpperCase() === "PM" ? 12 : 0) : hour) * 60 + minute;
}

export function visitTimes(fields: Fields) {
  const start = minutes(fields.start);
  const end = minutes(fields.end);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fields.date) ||
      !/^\d{2}:\d{2}$/.test(fields.start) || !/^\d{2}:\d{2}$/.test(fields.end) ||
      !(end > start) || !fields.technician || !fields.employeeId) {
    throw new Error("Select a technician and enter a valid date and start/end time.");
  }
  if (start % 15 !== 0 || end % 15 !== 0) {
    throw new Error("Select start and end times in 15-minute increments (Eastern Time).");
  }
  const startIso = toManualRecordTimestamp(fields.date, fields.start)!;
  const endIso = toManualRecordTimestamp(fields.date, fields.end)!;
  const local = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/New_York", dateStyle: "short", timeStyle: "short",
  });
  if (local.format(new Date(startIso)) !== fields.date + " " + fields.start ||
      local.format(new Date(endIso)) !== fields.date + " " + fields.end) {
    throw new Error("Choose a valid local visit date and time.");
  }
  return { start, end, startIso, endIso };
}

export async function scheduleConflicts(fields: Fields, times: ReturnType<typeof visitTimes>) {
  const sameTech = (name?: string | null) => name?.trim().toLowerCase() === fields.technician.toLowerCase();
  const overlaps = (start: number, end: number) => start < times.end && end > times.start;
  const [invoices, manualJobs] = await Promise.all([
    listInvoices(1000, fields.date),
    listManualDispatchJobs(1000, fields.date),
  ]);
  if (invoices.length === 1000 || manualJobs.length === 1000) throw new Error("CRM schedule exceeds the conflict check limit.");
  const conflicts: string[] = [];
  for (const invoice of invoices) {
    if (!sameTech(invoice.assigned_technician)) continue;
    if (invoice.status === "void" || ["canceled", "reschedule", "completed"].includes(invoice.job_status ?? "")) continue;
    const [from, to] = (invoice.service_window ?? "").split(/\s+-\s+/).map(minutes);
    const exact = minutes(invoice.service_time ?? "");
    // Exact starts have no duration in the CRM. Use the calendar window when available.
    if (Number.isFinite(from) && Number.isFinite(to) ? overlaps(from, to) :
        !Number.isFinite(exact) || overlaps(exact, exact + 120)) {
      conflicts.push("DAPL invoice " + invoice.invoice_number + " · " + (invoice.service_window || invoice.service_time || "time unspecified"));
    }
  }
  for (const job of manualJobs) {
    if (!sameTech(job.assigned_technician)) continue;
    const start = (Date.parse(job.scheduled_start) - Date.parse(times.startIso)) / 60_000 + times.start;
    const end = (Date.parse(job.scheduled_end ?? "") - Date.parse(times.startIso)) / 60_000 + times.start;
    if (!Number.isFinite(start) || overlaps(start, Number.isFinite(end) ? end : start + 120)) {
      conflicts.push("DAPL " + job.name + " · " + job.scheduled_start + (job.scheduled_end ? "–" + job.scheduled_end : ""));
    }
  }
  for (let page = 1; page <= 20; page++) {
    const query = new URLSearchParams({
      "employee_ids[]": fields.employeeId, scheduled_start_max: times.endIso,
      scheduled_end_min: times.startIso, page: String(page), page_size: "100",
    });
    const response = await hcpRequest("/jobs?" + query);
    if (!response.ok) throw new Error("Could not verify the technician’s Housecall Pro jobs.");
    const result = await response.json();
    if (!Array.isArray(result.jobs)) throw new Error("Unexpected Housecall Pro schedule response.");
    for (const job of result.jobs) {
      if (job.deleted_at || /cancel|complete/i.test(job.work_status ?? "")) continue;
      const start = Date.parse(job.schedule?.scheduled_start ?? "");
      const end = Date.parse(job.schedule?.scheduled_end ?? "");
      if (start < Date.parse(times.endIso) && end > Date.parse(times.startIso)) {
        const format = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", timeStyle: "short" });
        conflicts.push("Housecall Pro Job " + (job.invoice_number || job.id) + " · " + format.format(start) + "–" + format.format(end));
      }
    }
    if (result.jobs.length < 100 || page >= result.total_pages) return conflicts;
  }
  throw new Error("Housecall Pro schedule exceeds the conflict check limit.");
}
