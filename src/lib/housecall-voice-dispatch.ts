import { toManualRecordTimestamp } from "@/lib/supabase-leads";
import { listInvoices } from "@/lib/supabase-invoices";
import { listManualDispatchJobs } from "@/lib/supabase-dispatch-jobs";
import type { Fields } from "@/lib/housecall-voice";

export async function hcpRequest(path: string, body?: object, method = body ? "POST" : "GET") {
  const key = process.env.HOUSECALL_PRO_API_KEY;
  if (!key) throw new Error("Housecall Pro API key is not configured.");
  return fetch("https://api.housecallpro.com" + path, {
    method,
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
type Customer = Person & { addresses?: Address[]; mobile_number?: string; home_number?: string; work_number?: string };
const personName = (person: Person) => [person.first_name, person.last_name].filter(Boolean).join(" ");
const addressLabel = (address?: Address) => address
  ? [address.street, address.street_line_2, address.city, address.state, address.zip].filter(Boolean).join(", ")
  : "";

async function searchHcpCustomers(search: string, pageSize: number) {
  const response = await hcpRequest("/customers?" + new URLSearchParams({ q: search, page_size: String(pageSize) }));
  if (!response.ok) throw new Error("Could not search Housecall Pro customers.");
  const result = await response.json() as { customers: Customer[]; total_pages?: number };
  if (!Array.isArray(result.customers)) throw new Error("Unexpected Housecall Pro customer response.");
  return result;
}

export async function findHcpCustomers(search: string): Promise<HcpCustomer[]> {
  const { customers } = await searchHcpCustomers(search, 25);
  return customers.map(customerOption);
}

function customerOption(customer: Customer): HcpCustomer {
  return {
    id: customer.id,
    label: [personName(customer), customer.mobile_number || customer.home_number].filter(Boolean).join(" · "),
    addresses: (customer.addresses ?? []).map((address) => ({
      id: address.id,
      label: addressLabel(address),
    })),
  };
}

const normalizeName = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const addressTokens: Record<string, string> = {
  street: "st", road: "rd", avenue: "ave", drive: "dr", lane: "ln",
  court: "ct", place: "pl", boulevard: "blvd", circle: "cir", apartment: "unit", apt: "unit", suite: "unit", ste: "unit",
};
const normalizeAddress = (value?: string | null) => normalizeName(value ?? "").split(" ").map((part) => addressTokens[part] ?? part).join(" ");
const normalizeUnit = (value?: string | null) => normalizeAddress(value).replace(/^unit\s+/, "");
const phoneDigits = (value?: string | null) => (value ?? "").replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");

export class CallCustomerChoiceRequired extends Error {
  constructor(readonly customers: HcpCustomer[]) {
    super("Multiple Housecall Pro records could match. Select the correct customer.");
  }
}

export async function resolveCallCustomer(fields: Fields, selectedCustomerId?: string): Promise<Partial<Fields>> {
  const digits = phoneDigits(fields.phone);
  const fullPhone = /^[2-9]\d{2}[2-9]\d{6}$/.test(digits) ? digits : "";
  const suffix = fields.phoneLastFour || (/^\d{4}$/.test(digits) ? digits : "");

  const searches = [searchHcpCustomers(fields.customer, 100)];
  if (fullPhone) searches.push(searchHcpCustomers(fullPhone, 100));
  const results = await Promise.all(searches);
  if (results.some(({ customers, total_pages }) => customers.length >= 100 || (total_pages ?? 0) > 1)) {
    throw new Error("Too many Housecall Pro matches. Check the customer's full name and callback number.");
  }

  const candidates = [...new Map(results.flatMap(({ customers }) =>
    customers.map((customer) => [customer.id, customer] as const))).values()];
  const sameName = (customer: Customer) => normalizeName(personName(customer)) === normalizeName(fields.customer);
  const numbers = (customer: Customer) => [customer.mobile_number, customer.home_number, customer.work_number].map(phoneDigits);
  const sameSite = (address: Address) => normalizeAddress(address.street) === normalizeAddress(fields.street) &&
    normalizeName(address.city ?? "") === normalizeName(fields.city) &&
    normalizeName(address.state ?? "") === normalizeName(fields.state) && address.zip?.slice(0, 5) === fields.zip.slice(0, 5);
  const matchingAddresses = (customer: Customer) => (customer.addresses ?? []).filter((address) =>
    sameSite(address) && normalizeUnit(address.street_line_2) === normalizeUnit(fields.unit));

  const phoneMatches = fullPhone ? candidates.filter((customer) => numbers(customer).includes(fullPhone)) : [];
  const matches = fullPhone ? phoneMatches.filter(sameName) : candidates.filter((customer) =>
    sameName(customer) && matchingAddresses(customer).length &&
    (!suffix || numbers(customer).some((phone) => phone.endsWith(suffix))));
  const possibleMatches = phoneMatches.length > 1 ? phoneMatches :
    matches.length ? matches : candidates.filter((candidate) =>
      phoneMatches.includes(candidate) || sameName(candidate) || matchingAddresses(candidate).length);
  const selected = selectedCustomerId && possibleMatches.length > 1
    ? possibleMatches.find((candidate) => candidate.id === selectedCustomerId) : undefined;
  if (possibleMatches.length > 1 && !selected) {
    throw new CallCustomerChoiceRequired(possibleMatches.map(customerOption));
  }
  const customer = selected ?? matches[0];
  if (!customer) {
    if (!fullPhone) throw new Error("Enter a full callback number to create a new customer.");
    if (possibleMatches.length) {
      throw new Error("A similar customer already exists. Check the name, callback number and address.");
    }
    return { phone: fullPhone };
  }
  const addresses = matchingAddresses(customer);
  if (addresses.length > 1 || (!addresses.length && (customer.addresses ?? []).some(sameSite))) {
    throw new Error("The service unit or address needs confirmation. Select the address manually.");
  }
  return {
    customerId: customer.id, addressId: addresses[0]?.id ?? "",
    phone: fullPhone || numbers(customer).find((number) => suffix && number.endsWith(suffix)) || fields.phone,
  };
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
      !(end > start) || !fields.technician || !fields.employeeId ||
      fields.additionalTechnicians?.some(({ technician }) => !technician)) {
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

export function assignedCallTechnicians(fields: Fields) {
  return [{ employeeId: fields.employeeId, technician: fields.technician }, ...(fields.additionalTechnicians ?? [])];
}

export async function scheduleConflicts(fields: Fields, times: ReturnType<typeof visitTimes>) {
  const technicians = assignedCallTechnicians(fields);
  const schedules = await Promise.all(technicians.map(async (technician) => {
    const conflicts = await technicianConflicts({ ...fields, ...technician }, times);
    return technicians.length > 1 ? conflicts.map((conflict) => technician.technician + " · " + conflict) : conflicts;
  }));
  return schedules.flat();
}

async function technicianConflicts(fields: Fields, times: ReturnType<typeof visitTimes>) {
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

export type TravelEstimate =
  | { unavailable: string }
  | { from: string; departure: string; arrival: string; minutes: number; timing: "by-start" | "within-window" | "after-window" };

export type TechnicianTravel = { employeeId: string; technician: string; estimate: TravelEstimate };

export function estimateTechnicianTravel(fields: Fields, times: ReturnType<typeof visitTimes>): Promise<TechnicianTravel[]> {
  return Promise.all(assignedCallTechnicians(fields).map(async (technician) => ({
    ...technician,
    estimate: await estimateVisitTravel({ ...fields, ...technician }, times),
  })));
}

type PreviousStop = { label: string; address: string; start: number; end: number };

async function previousHcpStops(fields: Fields, dayStart: string, visitStart: string) {
  const stops: PreviousStop[] = [];
  for (let page = 1; page <= 20; page++) {
    const query = new URLSearchParams({
      "employee_ids[]": fields.employeeId, scheduled_start_min: dayStart,
      scheduled_start_max: visitStart, page: String(page), page_size: "100",
    });
    const response = await hcpRequest("/jobs?" + query);
    if (!response.ok) throw new Error("Could not load previous jobs.");
    const result = await response.json() as {
      total_pages?: number;
      jobs: {
        id: string; invoice_number?: string; deleted_at?: string; work_status?: string;
        address?: Address; schedule?: { scheduled_start?: string; scheduled_end?: string };
      }[];
    };
    for (const job of result.jobs) {
      if (job.deleted_at || /cancel/i.test(job.work_status ?? "")) continue;
      stops.push({
        label: "Housecall Pro Job " + (job.invoice_number || job.id),
        address: addressLabel(job.address),
        start: Date.parse(job.schedule?.scheduled_start ?? ""),
        end: Date.parse(job.schedule?.scheduled_end ?? ""),
      });
    }
    if (result.jobs.length < 100 || (result.total_pages !== undefined && page >= result.total_pages)) return stops;
  }
  throw new Error("Previous Housecall Pro jobs exceed the lookup limit.");
}

async function visitAddress(fields: Fields) {
  if (!fields.addressId) {
    return fields.street && fields.city && fields.state && fields.zip
      ? [fields.street, fields.unit, fields.city, fields.state, fields.zip].filter(Boolean).join(", ")
      : fields.address;
  }
  if (!fields.customerId) return "";
  const response = await hcpRequest("/customers/" + encodeURIComponent(fields.customerId));
  if (!response.ok) throw new Error("Could not load the selected customer address.");
  const result = await response.json() as { addresses?: Address[]; customer?: { addresses?: Address[] } };
  return addressLabel((result.addresses ?? result.customer?.addresses)?.find(({ id }) => id === fields.addressId));
}

export async function estimateVisitTravel(fields: Fields, times: ReturnType<typeof visitTimes>): Promise<TravelEstimate> {
  const apiKey = process.env.GOOGLE_MAPS_ROUTES_API_KEY?.trim();
  if (!apiKey) return { unavailable: "Google Maps Routes is not configured." };

  try {
    const dayStart = toManualRecordTimestamp(fields.date, "00:00")!;
    const [destination, hcpStops, manualJobs, invoices] = await Promise.all([
      visitAddress(fields),
      previousHcpStops(fields, dayStart, times.startIso),
      listManualDispatchJobs(1000, fields.date),
      listInvoices(1000, fields.date),
    ]);
    if (!destination) return { unavailable: "Select or enter the new visit address." };
    if (manualJobs.length === 1000 || invoices.length === 1000) throw new Error("CRM schedule exceeds lookup limit.");

    const sameTech = (name?: string | null) => name?.trim().toLowerCase() === fields.technician.trim().toLowerCase();
    const stops = [...hcpStops];
    for (const job of manualJobs) {
      if (!sameTech(job.assigned_technician)) continue;
      stops.push({
        label: job.name, address: job.service_address, start: Date.parse(job.scheduled_start),
        end: Date.parse(job.scheduled_end ?? ""),
      });
    }
    for (const invoice of invoices) {
      if (!sameTech(invoice.assigned_technician) || invoice.status === "void" ||
          /cancel|reschedule/i.test(invoice.job_status ?? "")) continue;
      const [from, to] = (invoice.service_window ?? "").split(/\s+-\s+/);
      const start = minutes(from ?? "");
      const end = minutes(to ?? "");
      const timestamp = (value: number) => Number.isFinite(value)
        ? Date.parse(toManualRecordTimestamp(fields.date, `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`) ?? "")
        : NaN;
      stops.push({
        label: "DAPL invoice " + invoice.invoice_number,
        address: invoice.service_address ?? "",
        start: timestamp(Number.isFinite(start) ? start : minutes(invoice.service_time ?? "")),
        end: timestamp(end),
      });
    }

    const visitStart = Date.parse(times.startIso);
    const firstStart = Date.parse(dayStart);
    const previous = stops.filter(({ start }) => start >= firstStart && start <= visitStart)
      .sort((a, b) => b.start - a.start || (b.end || 0) - (a.end || 0))[0];
    if (!previous) return { unavailable: "No earlier job found for this technician on this date." };
    if (!previous.address || !(previous.end > previous.start)) {
      return { unavailable: `Add a service address and a scheduled end time for ${previous.label} to estimate travel.` };
    }

    const departure = new Date(previous.end).toISOString();
    const response = await fetch("https://routes.googleapis.com/directions/v2:computeRoutes", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": apiKey, "X-Goog-FieldMask": "routes.duration" },
      body: JSON.stringify({
        origin: { address: previous.address }, destination: { address: destination },
        travelMode: "DRIVE", routingPreference: "TRAFFIC_AWARE",
        ...(previous.end > Date.now() + 60_000 ? { departureTime: departure } : {}),
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) throw new Error("The routing service rejected the request.");
    const { routes } = await response.json() as { routes?: { duration?: string }[] };
    const duration = /^(\d+(?:\.\d+)?)s$/.exec(routes?.[0]?.duration ?? "");
    if (!duration) return { unavailable: "Google Maps could not find a driving route between the addresses." };
    const driveMinutes = Math.ceil(Number(duration[1]) / 60);
    const arrival = previous.end + driveMinutes * 60_000;
    return {
      from: previous.label, departure, arrival: new Date(arrival).toISOString(), minutes: driveMinutes,
      timing: arrival <= visitStart ? "by-start" : arrival <= Date.parse(times.endIso) ? "within-window" : "after-window",
    };
  } catch {
    return { unavailable: "Could not calculate travel time. Check the addresses or try again." };
  }
}
