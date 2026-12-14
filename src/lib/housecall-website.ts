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
    throw new Error("Ambiguous customer");
  }
  return matches[0]?.id;
}

function leadBody(lead: LeadRecord, phone: string, customerId?: string) {
  const [first_name, ...rest] = lead.name.trim().split(/\s+/);
  return {
    ...(customerId ? { customer_id: customerId } : {
      customer: { first_name, last_name: rest.join(" "), mobile_number: phone, email: lead.email || undefined },
    }),
    lead_source: websiteSource,
    note: [
      `DAPL ref: ${lead.id}`,
      [lead.name, lead.phone, lead.email].filter(Boolean).join(" | "),
      lead.appliance, lead.service_address,
      lead.preferred_date && `Preferred date: ${lead.preferred_date}`,
      lead.promo_code && `Promo: ${lead.promo_code}`,
      lead.lead_source && `Form: ${lead.lead_source}`,
      lead.message,
    ].filter(Boolean).join("\n"),
  };
}

export async function exportWebsiteLead(id: string, actor: string) {
  let reserved = false;
  let stage = "Read website lead";
  let externalId = "";
  try {
    const lead = await getSupabaseLeadById(id);
    if (!lead) throw new Error("Missing lead");
    if (lead.housecall_pro_lead_id) return "sent";
    const phone = localPhone(lead.phone);
    stage = "Verify phone number";
    if (phone.length !== 10) throw new Error("Invalid number");

    stage = "Check existing customers";
    const customerId = await findCustomer(phone).catch(async () => {
      await pause(1000);
      return findCustomer(phone);
    });
    const body = leadBody(lead, phone, customerId);
    stage = "Reserve export";
    reserved = await claimWebsiteExport(id, actor);
    if (!reserved) return "claimed";
    stage = "Confirm creation in Housecall Pro before retrying";
    let response = await hcpRequest("/leads", body);
    // Only repeat a write on explicit rate rejection. A timeout can mask a successful POST.
    if (response.status === 429) {
      const wait = Number(response.headers.get("Retry-After") ?? 2);
      if (wait >= 0 && wait <= 10) {
        await pause(wait * 1000);
        response = await hcpRequest("/leads", body);
      }
    }
    if (!response.ok) {
      stage += ` (HTTP ${response.status})`;
      throw new Error("HCP request failed");
    }
    const result = await response.json();
    const key = result.id ?? result.lead?.id;
    if (typeof key !== "string" || !key.trim()) throw new Error("Missing HCP ID");
    externalId = key;
    stage = "Link existing HCP lead";
    await linkWebsiteLead(id, key).catch(() => linkWebsiteLead(id, key));
    await createLeadActivity({ leadId: id, eventType: "hcp_exported", title: "Lead sent to Housecall Pro", details: key });
    return "sent";
  } catch {
    console.error("HCP website export needs review", { id, stage, externalId });
    await createLeadActivity({
      leadId: id, eventType: "hcp_review", title: "Housecall Pro export needs review",
      details: [stage, externalId].filter(Boolean).join(" · "),
    });
    return reserved ? "review" : "retry";
  }
}
