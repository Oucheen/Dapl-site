import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { getConfiguredAdminUsers } from "@/lib/admin-auth";
import { storageConfig } from "@/lib/housecall-voice";
import { getActiveCrmUserById } from "@/lib/supabase-admin-users";

export const issuer = "https://www.daplappliance.com";
export const mcpResource = issuer + "/api/integrations/chatgpt/mcp";
export const resourceMetadata = issuer + "/.well-known/oauth-protected-resource/api/integrations/chatgpt/mcp";
export const draftScope = "call-drafts:write";
export const authorizePath = "/admin/calls/chatgpt-connect";
export const tokenPath = "/api/integrations/chatgpt/oauth/token";
export const chatGptClientId = "https://chatgpt.com/oauth/client.json";
export const chatGptCallback = "https://chatgpt.com/connector_platform_oauth_redirect";
export const tokenLifetimeSeconds = 60 * 60 * 24;
const codeLifetimeMs = 5 * 60 * 1000;

export function readAuthorizationRequest(query: URLSearchParams) {
  const state = query.get("state");
  const challenge = query.get("code_challenge");
  const scope = query.get("scope");
  if (query.get("response_type") !== "code" ||
      query.get("client_id") !== chatGptClientId ||
      query.get("redirect_uri") !== chatGptCallback ||
      query.get("resource") !== mcpResource ||
      (scope !== null && scope !== draftScope) ||
      query.get("code_challenge_method") !== "S256" ||
      !state || state.length > 2048 ||
      !challenge || !/^[A-Za-z0-9_-]{43}$/.test(challenge)) {
    return null;
  }
  return { state, challenge };
}

function codeStore(query = new URLSearchParams()) {
  const { url, headers } = storageConfig();
  return {
    url: url + "/rest/v1/chatgpt_draft_oauth_codes?" + query,
    headers: { ...headers, "Content-Type": "application/json" },
  };
}

export async function issueCode(userId: string, challenge: string) {
  const config = codeStore();
  const now = Date.now();
  const cleanup = codeStore(new URLSearchParams({ expires_at: "lte." + new Date(now).toISOString() }));
  const code = randomBytes(32).toString("base64url");
  const [result] = await Promise.all([
    fetch(config.url, {
      method: "POST", headers: { ...config.headers, Prefer: "return=minimal" },
      body: JSON.stringify({
        code_hash: createHash("sha256").update(code).digest("hex"),
        code_challenge: challenge,
        user_id: userId,
        expires_at: new Date(now + codeLifetimeMs).toISOString(),
      }),
    }),
    fetch(cleanup.url, { method: "DELETE", headers: { ...cleanup.headers, Prefer: "return=minimal" } }).catch(() => null),
  ]);
  if (!result.ok) throw new Error("Could not authorize the DAPL connection.");
  return code;
}

export async function redeemCode(code: string, verifier: string) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(code) || !/^[A-Za-z0-9._~-]{43,128}$/.test(verifier)) return null;
  const config = codeStore(new URLSearchParams({
    code_hash: "eq." + createHash("sha256").update(code).digest("hex"),
    code_challenge: "eq." + createHash("sha256").update(verifier).digest("base64url"),
    expires_at: "gt." + new Date().toISOString(),
    select: "user_id",
  }));
  const response = await fetch(config.url, {
    method: "DELETE", headers: { ...config.headers, Prefer: "return=representation" },
  });
  if (!response.ok) throw new Error("Could not exchange the DAPL authorization code.");
  const [grant] = await response.json() as { user_id: string }[];
  return grant?.user_id ?? null;
}

function signature(payload: string) {
  const key = process.env.LEADS_ADMIN_SESSION_SECRET || storageConfig().headers.apikey;
  return createHmac("sha256", key).update("dapl-chatgpt-access:v1:" + payload).digest();
}

export function issueAccessToken(userId: string) {
  const payload = Buffer.from(JSON.stringify({
    iss: issuer, aud: mcpResource, sub: userId, scope: draftScope,
    exp: Math.floor(Date.now() / 1000) + tokenLifetimeSeconds,
  })).toString("base64url");
  return payload + "." + signature(payload).toString("base64url");
}

export function getAccessTokenUser(authorization: string | null) {
  const match = /^Bearer ([A-Za-z0-9_-]{1,2048})\.([A-Za-z0-9_-]{43})$/i.exec(authorization ?? "");
  if (!match) return null;
  const [, payload, proof] = match;
  if (!timingSafeEqual(signature(payload), Buffer.from(proof, "base64url"))) return null;
  try {
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (claims.iss !== issuer || claims.aud !== mcpResource || claims.scope !== draftScope ||
        typeof claims.sub !== "string" || !Number.isInteger(claims.exp) ||
        claims.exp <= Math.floor(Date.now() / 1000)) return null;
    return claims.sub as string;
  } catch {
    return null;
  }
}

export async function canSubmitDraftAs(userId: string) {
  const { user } = await getActiveCrmUserById(userId);
  if (user) return user.role === "owner" || user.can_review_call_intake === true;
  return getConfiguredAdminUsers().some(({ id, role }) => id === userId && role === "owner");
}
