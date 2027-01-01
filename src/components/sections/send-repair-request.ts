import { sendGTMEvent } from "@next/third-parties/google";
import { measureOpenAICustomerAction } from "@/lib/openai-pixel";

type RequestData = {
  name: string;
  phone: string;
  appliance: string;
  model?: string;
  address: string;
  zipCode: string;
  leadSource: string;
  contactMethod: string;
  message: string;
  company: FormDataEntryValue | null;
  promoCode?: string;
};

export async function sendRepairRequest(payload: RequestData): Promise<string | null> {
  const response = await fetch("/api/contact", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok || !data.ok) {
    return data.error || "Could not send your request. Please try again.";
  }
  try {
    sendGTMEvent({
      event: "generate_lead",
      form_name: payload.leadSource,
      appliance: payload.appliance,
      promo_code: payload.promoCode || "",
      lead_source: payload.leadSource,
    });
    measureOpenAICustomerAction("lead_created");
  } catch {
    // Analytics errors must not trigger a second submission.
  }
  return null;
}
