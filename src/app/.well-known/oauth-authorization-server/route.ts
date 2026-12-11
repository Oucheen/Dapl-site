import { authorizePath, draftScope, issuer, tokenPath } from "@/lib/chatgpt-draft-oauth";

export function GET() {
  return Response.json({
    issuer,
    authorization_endpoint: issuer + authorizePath,
    token_endpoint: issuer + tokenPath,
    authorization_response_iss_parameter_supported: true,
    client_id_metadata_document_supported: true,
    token_endpoint_auth_methods_supported: ["none"],
    code_challenge_methods_supported: ["S256"],
    grant_types_supported: ["authorization_code"],
    response_types_supported: ["code"],
    scopes_supported: [draftScope],
  });
}
