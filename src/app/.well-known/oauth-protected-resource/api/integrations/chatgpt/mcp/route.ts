import { draftScope, issuer, mcpResource } from "@/lib/chatgpt-draft-oauth";

export function GET() {
  return Response.json({
    resource: mcpResource,
    authorization_servers: [issuer],
    scopes_supported: [draftScope],
    bearer_methods_supported: ["header"],
  });
}
