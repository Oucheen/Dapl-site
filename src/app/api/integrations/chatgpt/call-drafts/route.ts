import { timingSafeEqual } from "node:crypto";
import { DraftInputError, maxDraftRequestLength, submitChatGptDraft } from "@/lib/chatgpt-call-draft";

function json(data: object, status: number) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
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
    if (Number(request.headers.get("content-length")) > maxDraftRequestLength * 4) {
      return json({ error: "Request is too long." }, 413);
    }
    const text = await request.text();
    if (text.length > maxDraftRequestLength) return json({ error: "Request is too long." }, 413);
    input = JSON.parse(text);
  } catch {
    return json({ error: "Send a valid JSON object." }, 400);
  }
  try {
    const receipt = await submitChatGptDraft(input, "integration:chatgpt");
    return json(receipt, receipt.already_received ? 200 : 201);
  } catch (error) {
    if (error instanceof DraftInputError) return json({ error: error.message }, 400);
    return json({ error: "DAPL could not save the call draft. Retry with the same transcript or call reference." }, 503);
  }
}
