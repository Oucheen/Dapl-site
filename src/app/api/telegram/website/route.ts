import { after } from "next/server";
import { dispatcherIds, websiteCallback } from "@/lib/telegram-website";
import { exportWebsiteLead } from "@/lib/housecall-website";

export const maxDuration = 90;

async function telegram(method: string, body: object) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body), signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) console.error("Telegram callback failed", method, response.status);
  } catch {
    console.error("Telegram request failed", method);
  }
}

export async function POST(request: Request) {
  const secret = process.env.TELEGRAM_HCP_WEBHOOK_SECRET?.trim();
  if (!secret || !process.env.TELEGRAM_BOT_TOKEN ||
      request.headers.get("x-telegram-bot-api-secret-token") !== secret) {
    return new Response(null, { status: 403 });
  }
  const query = (await request.json())?.callback_query;
  const message = query?.message;
  const data = query?.data;
  if (typeof data !== "string" || !/^hc[pj]:/.test(data)) return Response.json({ ok: true });
  const job = data.startsWith("hcj:");
  const actor = String(query.from?.id);
  const id = data.split(":")[1];
  const allowed = message?.chat?.id != null && String(message.chat.id) === process.env.TELEGRAM_CHAT_ID?.trim()
    && dispatcherIds().includes(actor) && websiteCallback(id, job) === data;
  const finished = data === "hcp:job" || data === "hcp:sent" || data === "hcp:review";
  after(async () => {
    await telegram("answerCallbackQuery", {
      callback_query_id: query.id,
      text: finished ? message.reply_markup?.inline_keyboard?.[0]?.[1]?.text
        : allowed ? "Checking Housecall Pro…" : "Access denied or export disabled.",
    });
    if (!allowed) return;
    const result = await exportWebsiteLead(id, actor, job);
    const target = { chat_id: message.chat.id, message_id: message.message_id };
    if (result === "identity" || result === "address" || result === "claimed" || result === "retry") {
      await telegram("sendMessage", {
        chat_id: target.chat_id, reply_parameters: { message_id: target.message_id },
        text: result === "claimed" ? "Export already requested. Check lead history before retrying."
          : result === "identity" ? "Not sent. Verify the customer name, phone and email in Housecall Pro."
          : result === "address" ? "Job not created. Verify street, city, state and ZIP."
          : "Not sent. Check the phone number and CRM connection, then try again.",
      });
      return;
    }
    const open = message.reply_markup?.inline_keyboard?.[0]?.[0];
    const status = result === "job" ? "✅ Job created" : result === "sent" ? "✅ Lead created" : "⚠️ Check Housecall Pro";
    await telegram("editMessageReplyMarkup", {
      ...target, reply_markup: { inline_keyboard: [[
        ...(open?.url ? [{ text: "Open lead", url: open.url }] : []),
        { text: status, callback_data: "hcp:" + result },
      ]] },
    });
  });
  return Response.json({ ok: true });
}
