import { createHash, timingSafeEqual } from "node:crypto";
import { drafts, readTranscriptFields } from "@/lib/housecall-voice";

const maxRequestLength = 99_000;
const maxTranscriptLength = 75_000;
const crmPath = "/admin/calls/housecall-voice";

function json(data: object, status: number) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

function draftId(source: string) {
  const hash = createHash("sha256").update("dapl-chatgpt-intake:" + source).digest("hex");
  return [hash.slice(0, 8), hash.slice(8, 12), "8" + hash.slice(13, 16),
    "8" + hash.slice(17, 20), hash.slice(20, 32)].join("-");
}

export async function POST(request: Request) {
  const secret = process.env.CHATGPT_DAPL_DRAFT_TOKEN?.trim();
  if (!secret || !/^[0-9a-f]{64}$/i.test(secret)) {
    return json({ error: "ChatGPT draft intake is not configured." }, 503);
  }
  const token = /^Bearer ([0-9a-f]{64})$/i.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!token || !timingSafeEqual(Buffer.from(token), Buffer.from(secret))) {
    return json({ error: "Invalid DAPL draft intake credential." }, 401);
  }
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return json({ error: "Send application/json." }, 415);
  }

  let input: unknown;
  try {
    if (Number(request.headers.get("content-length")) > maxRequestLength * 4) {
      return json({ error: "Request is too long." }, 413);
    }
    const text = await request.text();
    if (text.length > maxRequestLength) return json({ error: "Request is too long." }, 413);
    input = JSON.parse(text);
  } catch {
    return json({ error: "Send a valid JSON object." }, 400);
  }
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return json({ error: "Send a valid JSON object." }, 400);
  }

  const data = input as Record<string, unknown>;
  const transcript = typeof data.transcript === "string" ? data.transcript.trim() : "";
  if (!transcript || transcript.length > maxTranscriptLength || transcript.includes("\u0000")) {
    return json({ error: "Send a transcript between 1 and 75,000 characters." }, 400);
  }
  const source = data.source_reference;
  if (source !== undefined && (typeof source !== "string" || !source.trim() || source.length > 200 || source.includes("\u0000"))) {
    return json({ error: "Use a nonempty call reference of up to 200 characters." }, 400);
  }
  const fields = readTranscriptFields(data.fields);
  if (Object.values(fields).some((value) => value.includes("\u0000"))) {
    return json({ error: "The draft fields contain an unsupported character." }, 400);
  }

  const id = draftId(typeof source === "string"
    ? "reference:" + source.trim()
    : "transcript:" + transcript.replace(/\s+/g, " "));
  try {
    const inserted = await drafts(new URLSearchParams({ on_conflict: "id", select: "id" }), "POST", {
      id, fields, transcript, recording_name: "Sent by ChatGPT", audio_type: "text/plain",
      created_by: "integration:chatgpt", status: "review",
    }, { ignoreDuplicateId: true });

    return json({
      draft_id: id,
      received: true,
      already_received: inserted.length === 0,
      review_url: "https://www.daplappliance.com" + crmPath + "?draft=" + id,
    }, inserted.length ? 201 : 200);
  } catch {
    return json({ error: "DAPL could not save the call draft. Retry with the same transcript or call reference." }, 503);
  }
}
