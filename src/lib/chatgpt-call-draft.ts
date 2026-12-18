import { createHash } from "node:crypto";
import { drafts, readTranscriptFields } from "@/lib/housecall-voice";

export const maxDraftRequestLength = 99_000;
const maxTranscriptLength = 75_000;
const crmPath = "/admin/calls/housecall-voice";

export class DraftInputError extends Error {}

function draftId(source: string) {
  const hash = createHash("sha256").update("dapl-chatgpt-intake:" + source).digest("hex");
  return [hash.slice(0, 8), hash.slice(8, 12), "8" + hash.slice(13, 16),
    "8" + hash.slice(17, 20), hash.slice(20, 32)].join("-");
}

export async function submitChatGptDraft(input: unknown, createdBy: string) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new DraftInputError("Send a valid JSON object.");
  }

  const data = input as Record<string, unknown>;
  const transcript = typeof data.transcript === "string" ? data.transcript.trim() : "";
  if (!transcript || transcript.length > maxTranscriptLength || transcript.includes("\u0000")) {
    throw new DraftInputError("Send a transcript between 1 and 75,000 characters.");
  }
  const source = data.source_reference;
  if (source !== undefined && (typeof source !== "string" || !source.trim() || source.length > 200 || source.includes("\u0000"))) {
    throw new DraftInputError("Use a nonempty call reference of up to 200 characters.");
  }
  const fields = readTranscriptFields(data.fields, transcript);
  if (Object.values(fields).some((value) => value.includes("\u0000"))) {
    throw new DraftInputError("The draft fields contain an unsupported character.");
  }

  const id = draftId(typeof source === "string"
    ? "reference:" + source.trim()
    : "transcript:" + transcript.replace(/\s+/g, " "));
  const inserted = await drafts(new URLSearchParams({ on_conflict: "id", select: "id" }), "POST", {
    id, fields, transcript, recording_name: "Sent by ChatGPT", audio_type: "text/plain",
    created_by: createdBy, status: "review",
  }, { ignoreDuplicateId: true });

  return {
    draft_id: id,
    received: true,
    already_received: inserted.length === 0,
    review_url: "https://www.daplappliance.com" + crmPath + "?draft=" + id,
  };
}
