import { createHmac } from "node:crypto";

export function dispatcherIds() {
  return process.env.TELEGRAM_HCP_DISPATCHERS?.split(",").map(s => s.trim()).filter(s => /^\d+$/.test(s)) ?? [];
}

export function websiteCallback(id: string) {
  const secret = process.env.TELEGRAM_HCP_WEBHOOK_SECRET?.trim();
  if (!secret || !dispatcherIds().length || !process.env.HOUSECALL_PRO_API_KEY ||
      process.env.HOUSECALL_PRO_WEBSITE_LEADS_ENABLED === "false") return null;
  const signature = createHmac("sha256", secret).update(id).digest("base64url").slice(0, 20);
  return `hcp:${id}:${signature}`;
}
