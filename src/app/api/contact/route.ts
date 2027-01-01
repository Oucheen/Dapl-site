import { NextResponse } from "next/server";
import { websiteCallback } from "@/lib/telegram-website";
import { Resend } from "resend";
import { sendSmsOptInConfirmation } from "@/lib/customer-sms";
import { createLeadActivity } from "@/lib/supabase-activity";
import { saveLeadToSupabase } from "@/lib/supabase-leads";
import { buildUnifiedTelegramLeadMessage } from "@/lib/telegram-lead-message";

const MAX = {
  name: 120,
  phone: 40,
  email: 254,
  address: 300,
  message: 4000,
  appliance: 80,
  zipCode: 20,
  model: 120,
  contactMethod: 40,
  promoCode: 40,
  leadSource: 120,
  preferredDate: 10,
  preferredWindow: 40,
};

function validatePreferredDate(s: string): { ok: true; iso: string; label: string } | { ok: false } {
  if (!s) return { ok: true, iso: "", label: "" };
  if (s.length > MAX.preferredDate || !/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    return { ok: false };
  }
  const [y, mo, da] = s.split("-").map(Number);
  const parsed = new Date(Date.UTC(y, mo - 1, da));
  if (
    parsed.getUTCFullYear() !== y ||
    parsed.getUTCMonth() !== mo - 1 ||
    parsed.getUTCDate() !== da
  ) {
    return { ok: false };
  }
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const inputUtc = Date.UTC(y, mo - 1, da);
  if (inputUtc < todayUtc) {
    return { ok: false };
  }
  const label = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(parsed);
  return { ok: true, iso: s, label };
}

function escapeHtml(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function buildInquiryHtml(input: {
  name: string;
  phone: string;
  email: string;
  address: string;
  appliance: string;
  zipCode: string;
  model: string;
  contactMethod: string;
  promoCode: string;
  leadSource: string;
  preferredIso: string;
  preferredLabel: string;
  message: string;
}) {
  const {
    name,
    phone,
    email,
    address,
    appliance,
    zipCode,
    model,
    contactMethod,
    promoCode,
    leadSource,
    preferredIso,
    preferredLabel,
    message,
  } = input;

  return `
    <h2>New website inquiry</h2>
    <p><strong>Name:</strong> ${escapeHtml(name)}</p>
    <p><strong>Phone:</strong> ${escapeHtml(phone)}</p>
    ${email ? `<p><strong>Email:</strong> ${escapeHtml(email)}</p>` : ""}
    <p><strong>Address:</strong> ${escapeHtml(address)}</p>
    ${zipCode ? `<p><strong>ZIP code:</strong> ${escapeHtml(zipCode)}</p>` : ""}
    ${leadSource ? `<p><strong>Lead source:</strong> ${escapeHtml(leadSource)}</p>` : ""}
    ${appliance ? `<p><strong>Appliance:</strong> ${escapeHtml(appliance)}</p>` : ""}
    ${model ? `<p><strong>Model / serial:</strong> ${escapeHtml(model)}</p>` : ""}
    ${contactMethod ? `<p><strong>Preferred contact:</strong> ${escapeHtml(contactMethod)}</p>` : ""}
    ${promoCode ? `<p><strong>Promo code:</strong> ${escapeHtml(promoCode)}</p>` : ""}
    ${
      preferredIso
        ? `<p><strong>Preferred service date:</strong> ${escapeHtml(preferredLabel)} (${escapeHtml(preferredIso)})</p>`
        : ""
    }
    <p><strong>Message:</strong></p>
    <p>${escapeHtml(message).replace(/\n/g, "<br/>")}</p>
  `;
}

function getRequestOrigin(request: Request) {
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();

  if (forwardedHost) {
    return `${forwardedProto || "https"}://${forwardedHost}`;
  }

  return new URL(request.url).origin;
}

function getAdminLeadUrl(request: Request, leadId: string | undefined) {
  if (!leadId) {
    return "";
  }

  return `${getRequestOrigin(request)}/admin/leads/${leadId}`;
}

function getAdminLeadsSearchUrl(request: Request, query: string) {
  const trimmedQuery = query.trim();

  if (!trimmedQuery) {
    return `${getRequestOrigin(request)}/admin/leads`;
  }

  const params = new URLSearchParams({ q: trimmedQuery, view: "all" });
  return `${getRequestOrigin(request)}/admin/leads?${params.toString()}`;
}

async function sendEmailNotification(input: {
  apiKey: string;
  to: string;
  from: string;
  replyTo?: string;
  subject: string;
  html: string;
}) {
  const resend = new Resend(input.apiKey);
  const { error } = await resend.emails.send({
    from: input.from,
    to: [input.to],
    ...(input.replyTo ? { replyTo: input.replyTo } : {}),
    subject: input.subject,
    html: input.html,
  });

  if (error) {
    throw error;
  }
}

async function sendTelegramNotification(input: {
  botToken: string;
  chatId: string;
  text: string;
  buttons?: ({ text: string; url: string } | { text: string; callback_data: string })[];
}) {
  const buttons = input.buttons ?? [];
  const send = () => fetch(
    `https://api.telegram.org/bot${input.botToken}/sendMessage`,
    {
      signal: AbortSignal.timeout(6000),
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        chat_id: input.chatId,
        text: input.text,
        ...(buttons.length
          ? {
              reply_markup: {
                inline_keyboard: [buttons],
              },
            }
          : {}),
      }),
    },
  );

  // Retry only the notification. Telegram may already have accepted it before a reset.
  const response = await send().catch(async error => {
    const code = error?.cause?.code ?? error?.name;
    if (!["ECONNRESET", "ETIMEDOUT", "UND_ERR_SOCKET", "UND_ERR_CONNECT_TIMEOUT", "TimeoutError", "EAI_AGAIN"].includes(code)) {
      throw error;
    }
    console.warn("Telegram notification retry", code);
    await new Promise(resolve => setTimeout(resolve, 750));
    return send();
  });
  if (!response.ok) {
    const details = await response.json().catch(() => null);
    const reason = String(details?.description || "Unknown error");
    // A rejected keyboard must not prevent delivery of the lead itself.
    if (response.status === 400 && buttons.length && /button|keyboard|reply markup|wrong http url/i.test(reason)) {
      const fallback = buttons.filter(button => "url" in button);
      console.warn("Telegram rejected lead keyboard", reason);
      await sendTelegramNotification({
        ...input, buttons: fallback.length < buttons.length ? fallback : [],
      });
      return;
    }
    throw new Error(`Telegram error: ${response.status} ${reason}`);
  }
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const data = body as Record<string, unknown>;

  // Honeypot: bots often fill hidden fields
  const trap = typeof data.company === "string" ? data.company.trim() : "";
  if (trap.length > 0) {
    return NextResponse.json({ ok: true });
  }

  const name = typeof data.name === "string" ? data.name.trim() : "";
  const phone = typeof data.phone === "string" ? data.phone.trim() : "";
  const email = typeof data.email === "string" ? data.email.trim() : "";
  const suppliedAddress = typeof data.address === "string" ? data.address.trim() : "";
  const appliance = typeof data.appliance === "string" ? data.appliance.trim() : "";
  const zipCode = typeof data.zipCode === "string" ? data.zipCode.trim() : "";
  const model = typeof data.model === "string" ? data.model.trim() : "";
  const contactMethod = typeof data.contactMethod === "string" ? data.contactMethod.trim() : "";
  const promoCode = typeof data.promoCode === "string" ? data.promoCode.trim() : "";
  const leadSource = typeof data.leadSource === "string" ? data.leadSource.trim() : "";
  const preferredDateRaw =
    typeof data.preferredDate === "string" ? data.preferredDate.trim() : "";
  const preferredWindow =
    typeof data.preferredWindow === "string" ? data.preferredWindow.trim() : "";
  const message = typeof data.message === "string" ? data.message.trim() : "";
  const smsConsent = data.smsConsent === true;

  const assistant = leadSource === "homepage-repair-assistant" || leadSource === "service-repair-assistant";
  if (assistant && (!name || !/^[0-9]{10}$/.test(phone.replace(/\D/g, "")) ||
      (zipCode && !/^[0-9]{5}$/.test(zipCode)) || contactMethod !== "Call me" || smsConsent)) {
    return NextResponse.json({ error: "Check your callback details." }, { status: 400 });
  }
  const address = assistant
    ? [suppliedAddress, zipCode, "Address pending — call to confirm"].filter(Boolean).join(" · ")
    : suppliedAddress;

  const leadName = name || "Website lead";

  if (leadName.length > MAX.name) {
    return NextResponse.json({ error: "Please enter a shorter name." }, { status: 400 });
  }
  if (!phone || phone.length > MAX.phone) {
    return NextResponse.json({ error: "Please enter a valid phone number." }, { status: 400 });
  }
  if (email && (!isValidEmail(email) || email.length > MAX.email)) {
    return NextResponse.json({ error: "Please enter a valid email." }, { status: 400 });
  }
  if (!address || address.length > MAX.address) {
    return NextResponse.json({ error: "Please enter the service address." }, { status: 400 });
  }
  if (!message || message.length > MAX.message) {
    return NextResponse.json({ error: "Please describe the issue." }, { status: 400 });
  }
  if (appliance.length > MAX.appliance) {
    return NextResponse.json({ error: "Invalid appliance selection." }, { status: 400 });
  }
  if (!appliance) {
    return NextResponse.json({ error: "Please choose the appliance type." }, { status: 400 });
  }
  if ((!assistant && !zipCode) || zipCode.length > MAX.zipCode) {
    return NextResponse.json({ error: "Please enter a valid ZIP code." }, { status: 400 });
  }
  if (model.length > MAX.model) {
    return NextResponse.json({ error: "Model or serial is too long." }, { status: 400 });
  }
  if (!contactMethod || contactMethod.length > MAX.contactMethod) {
    return NextResponse.json({ error: "Please choose your preferred contact method." }, { status: 400 });
  }
  if (promoCode.length > MAX.promoCode) {
    return NextResponse.json({ error: "Promo code is too long." }, { status: 400 });
  }
  if (leadSource.length > MAX.leadSource) {
    return NextResponse.json({ error: "Lead source is too long." }, { status: 400 });
  }
  if (preferredWindow.length > MAX.preferredWindow) {
    return NextResponse.json({ error: "Preferred time window is too long." }, { status: 400 });
  }

  const preferred = validatePreferredDate(preferredDateRaw);
  if (!preferred.ok) {
    return NextResponse.json(
      { error: "Please choose a valid preferred date (today or later), or leave it blank." },
      { status: 400 },
    );
  }

  const to = process.env.CONTACT_TO_EMAIL ?? "dapl.appliance.repair@gmail.com";
  const from =
    process.env.CONTACT_FROM_EMAIL ?? "DAPL Website <onboarding@resend.dev>";
  const apiKey = process.env.RESEND_API_KEY;
  const telegramBotToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const telegramChatId = process.env.TELEGRAM_CHAT_ID?.trim();

  const hasEmailChannel = Boolean(apiKey);
  const hasTelegramChannel = Boolean(telegramBotToken && telegramChatId);
  if (!hasTelegramChannel) console.warn("Telegram notifications disabled: missing token or chat ID");

  if (!hasEmailChannel && !hasTelegramChannel) {
    return NextResponse.json(
      {
        error:
          "Notifications are not configured yet. Add email or Telegram settings to your server environment.",
      },
      { status: 503 },
    );
  }

  const subject = `DAPL Website: ${leadName}`;
  const leadStorageResult = await saveLeadToSupabase({
    name: leadName,
    phone,
    email,
    address,
    appliance,
    promoCode,
    leadSource,
    preferredDate: preferred.iso,
    message,
  });

  if (!leadStorageResult.saved && !leadStorageResult.skipped) {
    console.error("Supabase lead storage error:", leadStorageResult.error);
  }

  if (!leadStorageResult.saved && leadStorageResult.skipped) {
    console.warn(
      "Supabase lead storage skipped: SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is missing.",
    );
  }

  if (leadStorageResult.saved && leadStorageResult.id) {
    await createLeadActivity({
      leadId: leadStorageResult.id,
      eventType: "lead_received",
      title: "New lead received",
      details: leadSource ? `Submitted from ${leadSource}.` : "Submitted from the website.",
    });

    if (smsConsent) {
      const optInSmsResult = await sendSmsOptInConfirmation(phone);

      if (optInSmsResult.ok) {
        await createLeadActivity({
          leadId: leadStorageResult.id,
          eventType: "sms_opt_in_confirmation_sent",
          title: "SMS opt-in confirmation sent",
          details: `Sent to ${optInSmsResult.to}.`,
          metadata: { messageSid: optInSmsResult.messageSid },
        });
      } else {
        console.error("SMS opt-in confirmation failed:", optInSmsResult);
        await createLeadActivity({
          leadId: leadStorageResult.id,
          eventType: "sms_opt_in_confirmation_failed",
          title: "SMS opt-in confirmation failed",
          details:
            optInSmsResult.details ||
            `Could not send opt-in confirmation (${optInSmsResult.reason}).`,
          metadata: { reason: optInSmsResult.reason },
        });
      }
    }
  }

  const html = buildInquiryHtml({
    name: leadName,
    phone,
    email,
    address,
    appliance,
    zipCode,
    model,
    contactMethod,
    promoCode,
    leadSource,
    preferredIso: preferred.iso,
    preferredLabel: preferred.label,
    message,
  });
  const adminLeadUrl = getAdminLeadUrl(
    request,
    leadStorageResult.saved ? leadStorageResult.id : undefined,
  );
  const adminLeadsFallbackUrl = getAdminLeadsSearchUrl(request, phone);
  const exportId = leadStorageResult.saved && leadSource !== "chat-widget" ? leadStorageResult.id : undefined;
  const callback = exportId && websiteCallback(exportId);
  const jobCallback = !assistant && exportId && websiteCallback(exportId, true);
  const repeated = new Set([
    `ZIP code: ${zipCode}`, `Preferred contact: ${contactMethod}`, `Model / serial: ${model}`,
  ]);
  const telegramText = buildUnifiedTelegramLeadMessage({
    source: "Website",
    type: assistant ? "Callback requested" : "Form inquiry",
    name: leadName,
    phone,
    email,
    address,
    category: appliance,
    zipCode,
    model,
    contactMethod,
    promoCode,
    sourceDetail: leadSource,
    preferredDate: preferred.iso
      ? `${preferred.label} (${preferred.iso})`
      : "",
    message: message.split(/\r?\n/).filter(line => !repeated.has(line.trim())).join("\n").trim(),
  });

  let delivered = false;

  if (hasEmailChannel && apiKey) {
    try {
      await sendEmailNotification({
        apiKey,
        to,
        from,
        replyTo: email || undefined,
        subject,
        html,
      });
      delivered = true;
    } catch (error) {
      console.error("Resend error:", error);
    }
  }

  if (hasTelegramChannel && telegramBotToken && telegramChatId) {
    try {
      await sendTelegramNotification({
        botToken: telegramBotToken,
        chatId: telegramChatId,
        text: telegramText,
        buttons: [
          ...(leadSource === "chat-widget" ? [{ text: "Open lead", url: adminLeadUrl || adminLeadsFallbackUrl }] : []),
          ...(callback ? [{ text: "➕ Create Lead", callback_data: callback }] : []),
          ...(jobCallback ? [{ text: "🔧 Create Job", callback_data: jobCallback }] : []),
        ],
      });
      console.info("Telegram website notification accepted");
      delivered = true;
    } catch (error) {
      console.error("Telegram error:", error);
    }
  }

  if (!delivered) {
    return NextResponse.json(
      { error: "Could not send message. Please call or email us directly." },
      { status: 502 },
    );
  }

  return NextResponse.json({ ok: true });
}
