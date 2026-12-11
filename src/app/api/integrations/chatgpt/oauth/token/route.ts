import {
  canSubmitDraftAs, chatGptCallback, chatGptClientId, draftScope, issueAccessToken, mcpResource,
  redeemCode, tokenLifetimeSeconds,
} from "@/lib/chatgpt-draft-oauth";

function json(body: object, status: number) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store", Pragma: "no-cache" } });
}

export async function POST(request: Request) {
  try {
    const text = await request.text();
    if (!request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded") || text.length > 8192) {
      return json({ error: "invalid_request" }, 400);
    }
    const form = new URLSearchParams(text);
    if (form.get("client_id") !== chatGptClientId) return json({ error: "invalid_client" }, 400);
    if (form.get("grant_type") !== "authorization_code") return json({ error: "unsupported_grant_type" }, 400);
    if (form.get("redirect_uri") !== chatGptCallback || form.get("resource") !== mcpResource) {
      return json({ error: "invalid_grant" }, 400);
    }
    const userId = await redeemCode(form.get("code") ?? "", form.get("code_verifier") ?? "");
    if (!userId || !await canSubmitDraftAs(userId)) return json({ error: "invalid_grant" }, 400);
    return json({
      access_token: issueAccessToken(userId),
      token_type: "Bearer",
      expires_in: tokenLifetimeSeconds,
      scope: draftScope,
    }, 200);
  } catch {
    return json({ error: "server_error" }, 503);
  }
}
