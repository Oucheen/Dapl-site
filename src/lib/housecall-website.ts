import { setTimeout as pause } from "node:timers/promises";
import { hcpRequest } from "./housecall-voice-dispatch";
import { claimWebsiteExport, createLeadActivity } from "./supabase-activity";
import { getSupabaseLeadById, linkWebsiteLead, type LeadRecord } from "./supabase-leads";

export const websiteSource = "DAPL Website";

export function localPhone(value?: string | null) {
  return value?.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "") || "";
}

type Customer = {
  id: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  addresses?: Array<NonNullable<ReturnType<typeof serviceAddress>> & { id: string; street_line_2?: string }>;
  mobile_number?: string;
  home_number?: string;
  work_number?: string;
};

async function findCustomer(phone: string) {
  const path = "/customers?" + new URLSearchParams({ q: phone, page_size: "100" });
  const response = await hcpRequest(path);
  if (!response.ok) throw new Error("Customer lookup failed");
  const data: { customers: Customer[]; total_pages?: number } = await response.json();
  const matches = data.customers.filter(c =>
    [c.mobile_number, c.home_number, c.work_number].some(n => localPhone(n) === phone));
  if (matches.length > 1 || (data.total_pages ?? 1) > 1 || (matches.length && !matches[0].id)) {
    return null;
  }
  return matches.at(0);
}

function serviceAddress(value: string, zip: string) {
  // Google formatted US addresses or manual street, city, state with separate ZIP.
  const match = /^(\d[^,]*),\s*([^,\d]+),\s*([A-Z]{2})(?:\s+(\d{5}(?:-\d{4})?))?(?:,\s*USA)?$/i.exec(value);
  if (!match) return;
  const [, street, city, state, embedded] = match;
  // Older autocomplete copied the first five-digit number, including house numbers.
  const copiedHouseNumber = /^\d{5}$/.test(zip) && street.startsWith(zip + " ");
  if (embedded && zip && embedded.slice(0, 5) !== zip.slice(0, 5) && !copiedHouseNumber) return;
  const postal = embedded || zip;
  if (!/^\d{5}(-\d{4})?$/.test(postal)) return;
  return { street: street.trim(), city: city.trim(), state: state.toUpperCase(), zip: postal, country: "US" };
}

function leadBody(lead: LeadRecord, phone: string, customerId?: string) {
  const [first_name, ...rest] = lead.name.trim().split(/\s+/);
  const parts = lead.message.trim().split(/\r?\n(?:\r?\n)*(?=Preferred contact:|Model \/ serial:|Symptoms:|Preferred time window:|SMS consent:)/);
  function take(label: string) {
    const index = parts.findIndex(part => part.startsWith(label + ":"));
    return index < 0 ? "" : parts.splice(index, 1)[0].slice(label.length + 1).trim();
  }
  const zip = take("ZIP code");
  const model = take("Model / serial");
  const contact = take("Preferred contact");
  const time = take("Preferred time window");
  const consent = take("SMS consent");
  const issue = [take("Symptoms"), ...parts].filter(Boolean).join("\n");
  const raw = lead.service_address?.trim() || "";
  const address = serviceAddress(raw, zip);
  const display = zip && !raw.includes(zip)
    ? address ? `${raw.replace(/,\s*USA$/i, "")} ${zip}` : `${raw}\nZIP from form: ${zip}`
    : raw;
  const section = (...lines: (string | null | undefined)[]) => lines.filter(Boolean).join("\n");
  return {
    ...(customerId ? { customer_id: customerId } : {
      customer: { first_name, last_name: rest.join(" "), mobile_number: phone, email: lead.email || undefined },
    }),
    lead_source: websiteSource,
    ...(address ? { address } : {}),
    note: [
      section(lead.appliance && `Appliance: ${lead.appliance}`, model && `Model / serial: ${model}`),
      issue && `Issue: ${issue}`,
      display && `Service address: ${display}`,
      section(customerId && `Requested by: ${lead.name} · ${lead.phone}`,
        lead.email && `Email: ${lead.email}`, contact && `Preferred contact: ${contact}`,
        lead.preferred_date && `Preferred date: ${lead.preferred_date}`,
        time && `Preferred time: ${time}`, consent && `SMS consent: ${consent}`),
      section(lead.promo_code && `Promo: ${lead.promo_code}`, `Source: ${websiteSource}`),
    ].filter(Boolean).join("\n\n"),
  };
}

type Body = ReturnType<typeof leadBody>;

function normalize(value?: string) {
  return (value || "").trim().toLowerCase().replace(/\s+/g, " ");
}

async function createLead(body: Body) {
  let response = await hcpRequest("/leads", body);
  if (body.address && [400, 422].includes(response.status) &&
      /address|postal|zip code/i.test(await response.text())) {
    // Keep the complete address in notes if HCP rejects an inline address.
    response = await hcpRequest("/leads", { ...body, address: undefined });
  }
  // Only repeat a write on explicit rate rejection. A timeout can mask a successful POST.
  if (response.status === 429) {
    const wait = Number(response.headers.get("Retry-After") ?? 2);
    if (wait >= 0 && wait <= 10) {
      await pause(wait * 1000);
      response = await hcpRequest("/leads", body);
    }
  }
  if (!response.ok) {
    console.warn("HCP lead rejected", response.status);
    throw new Error("HCP request failed");
  }
  const result = await response.json();
  const key = result.id ?? result.lead?.id;
  if (typeof key !== "string" || !key.trim()) throw new Error("Missing HCP ID");
  return key;
}

// Do not copy raw validation errors into logs: HCP may echo customer data.
function validationHint(text: string) {
  const fields = ["customer_id", "address_id", "lead_source", "description", "notes",
    "schedule", "scheduled_start", "scheduled_end", "assigned_employee_ids",
    "line_items", "job_type", "business_unit", "job_fields", "invoice_number"];
  const reasons = ["required", "missing", "invalid", "not found", "not allowed",
    "unknown", "must be", "too long", "can't be blank", "already exists"];
  const normalized = text.toLowerCase().replace(/[_-]/g, " ");
  return [...fields, ...reasons].filter(word => normalized.includes(word.replaceAll("_", " "))).join(", ");
}

async function createJob(body: Body, customer: Customer | undefined, progress: (stage: string) => void) {
  const address = body.address;
  if (!address) throw new Error("Missing service address");
  async function write(path: string, kind: string, payload: object) {
    progress("Verify HCP " + kind + " creation");
    const response = await hcpRequest(path, payload);
    if (!response.ok) {
      const hint = validationHint(await response.text().catch(() => ""));
      progress(`Check HCP ${kind} (HTTP ${response.status})${hint ? ": " + hint : ""}`);
      throw new Error("HCP write failed");
    }
    const result = await response.json();
    const id = result.id ?? result[kind]?.id;
    if (typeof id !== "string" || !id.trim()) throw new Error("Missing HCP ID");
    return id;
  }
  const customerId = "customer_id" in body ? body.customer_id : await write("/customers", "customer", body.customer);
  const existing = customer?.addresses?.find(a => !a.street_line_2 &&
    normalize(a.street) === normalize(address.street) && normalize(a.city) === normalize(address.city) &&
    normalize(a.state) === normalize(address.state) && a.zip === address.zip);
  const addressId = existing?.id ?? await write("/customers/" + encodeURIComponent(customerId) + "/addresses", "address", address);
  // Time preferences are notes only. Dispatch assigns the visit and technician.
  return write("/jobs", "job", {
    customer_id: customerId, address_id: addressId, notes: body.note,
  });
}

export async function exportWebsiteLead(id: string, actor: string, job = false) {
  let reserved = false;
  let stage = "Read website lead";
  let externalId = "";
  try {
    const lead = await getSupabaseLeadById(id);
    if (!lead) throw new Error("Missing lead");
    // Only the original successful request may label the job with its dispatcher.
    if (lead.housecall_pro_job_id) return "claimed";
    if (lead.housecall_pro_lead_id) return "sent";
    const phone = localPhone(lead.phone);
    stage = "Verify phone number";
    if (phone.length !== 10) throw new Error("Invalid number");

    stage = "Check existing customers";
    const customer = await findCustomer(phone).catch(async () => {
      await pause(1000);
      return findCustomer(phone);
    });
    const name = normalize(lead.name);
    if (customer === null || (job && (!name || name === "website lead")) ||
        (customer && (name !== normalize([customer.first_name, customer.last_name].filter(Boolean).join(" ")) ||
          (customer.email && lead.email && normalize(customer.email) !== normalize(lead.email))))) {
      return "identity";
    }
    const body = leadBody(lead, phone, customer?.id);
    if (job && !body.address) return "address";
    stage = "Reserve export";
    reserved = await claimWebsiteExport(id, actor);
    if (!reserved) return "claimed";
    stage = "Confirm creation in Housecall Pro before retrying";
    const key = job
      ? await createJob(body, customer, value => { stage = value; })
      : await createLead(body);
    externalId = key;
    stage = job ? "Link existing HCP job" : "Link existing HCP lead";
    await linkWebsiteLead(id, key, job).catch(() => linkWebsiteLead(id, key, job));
    await createLeadActivity({ leadId: id, eventType: "hcp_exported", title: job ? "Job created in Housecall Pro" : "Lead sent to Housecall Pro", details: key });
    return job ? "job" : "sent";
  } catch {
    console.error("HCP website export needs review", { id, stage, externalId });
    await createLeadActivity({
      leadId: id, eventType: "hcp_review", title: "Housecall Pro export needs review",
      details: [stage, externalId].filter(Boolean).join(" · "),
    });
    return reserved ? "review" : "retry";
  }
}
