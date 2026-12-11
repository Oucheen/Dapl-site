import schema from "../../../../../../public/dapl-chatgpt-action.json";
import { DraftInputError, maxDraftRequestLength, submitChatGptDraft } from "@/lib/chatgpt-call-draft";
import { canSubmitDraftAs, draftScope, getAccessTokenUser, resourceMetadata } from "@/lib/chatgpt-draft-oauth";

const action = schema.paths["/api/integrations/chatgpt/call-drafts"].post;
const supportedVersions = ["2025-11-25", "2025-06-18", "2025-03-26"];
const securitySchemes = [{ type: "oauth2", scopes: [draftScope] }];
const tool = {
  name: "submit_dapl_call_draft",
  title: "Send call to DAPL for review",
  description: action.description + " Send only when the user asks to submit the call. Return the review link, and preserve the same transcript or call reference if retrying.",
  inputSchema: action.requestBody.content["application/json"].schema,
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  securitySchemes,
  _meta: { securitySchemes },
};

export async function POST(request: Request) {
  const headers = { "Cache-Control": "no-store" };
  let id: string | number | null = null;
  const reply = (result: object) => Response.json({ jsonrpc: "2.0", id, result }, { headers });
  const fail = (code: number, message: string, status = 200) =>
    Response.json({ jsonrpc: "2.0", id, error: { code, message } }, { status, headers });
  let payload: unknown;
  try {
    if (Number(request.headers.get("content-length")) > maxDraftRequestLength * 4) return fail(-32600, "Request too long.", 413);
    const text = await request.text();
    if (text.length > maxDraftRequestLength) return fail(-32600, "Request too long.", 413);
    payload = JSON.parse(text);
  } catch {
    return fail(-32700, "Invalid JSON.", 400);
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return fail(-32600, "Invalid request.", 400);
  const { id: requestId, method, jsonrpc, params } = payload as {
    id?: unknown;
    method?: unknown;
    jsonrpc?: unknown;
    params?: { protocolVersion?: string; name?: string; arguments?: unknown };
  };
  if (typeof requestId === "number" || typeof requestId === "string") id = requestId;
  if (jsonrpc !== "2.0" || typeof method !== "string") return fail(-32600, "Invalid request.", 400);
  if (requestId === undefined) return new Response(null, { status: 202, headers });
  if (method === "initialize") {
    const requested = params?.protocolVersion ?? "";
    return reply({
      protocolVersion: supportedVersions.includes(requested) ? requested : supportedVersions[0],
      capabilities: { tools: {} },
      serverInfo: { name: "dapl-call-drafts", version: "1.0.0" },
      instructions: "Send transcripts and suggested visit details as DAPL drafts. Each booking remains for dispatcher review.",
    });
  }
  if (method === "ping") return reply({});
  if (method === "tools/list") return reply({ tools: [tool] });
  if (method !== "tools/call") return fail(-32601, "Method not found.");
  if (params?.name !== tool.name) return fail(-32602, "Unknown tool.");

  const userId = getAccessTokenUser(request.headers.get("authorization"));
  try {
    if (!userId || !await canSubmitDraftAs(userId)) {
      return reply({
        isError: true,
        content: [{ type: "text", text: "Connect an authorized DAPL CRM account to send drafts." }],
        _meta: {
          "mcp/www_authenticate": [
            'Bearer resource_metadata="' + resourceMetadata + '", scope="' + draftScope +
            '", error="invalid_token", error_description="Authorization in DAPL is required"',
          ],
        },
      });
    }
    const receipt = await submitChatGptDraft(params.arguments, userId);
    return reply({
      structuredContent: receipt,
      content: [{
        type: "text",
        text: (receipt.already_received ? "This draft already exists. Review: " : "Saved for dispatcher review: ") + receipt.review_url,
      }],
    });
  } catch (error) {
    return reply({
      isError: true,
      content: [{
        type: "text",
        text: error instanceof DraftInputError ? error.message : "DAPL could not save the draft. Retry with the same transcript or call reference.",
      }],
    });
  }
}
