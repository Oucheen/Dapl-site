type ResponseUsage = {
  id: string;
  model?: string;
  usage?: { input_tokens: number; output_tokens: number; input_tokens_details?: { cached_tokens?: number } };
  output?: { type: string }[];
};

export function canSeeCosts(user: { id: string; role: string; name: string } | null) {
  if (!user || user.role !== "owner") return false;
  const configured = process.env.PRICEBOOK_OWNER_ID?.trim();
  if (configured) return user.id === configured;
  return user.id === "admin" && user.name === "Admin";
}

async function post(path: string, body: object) {
  const base = process.env.SUPABASE_URL?.trim().replace(/\/+$/, "").replace(/\/rest\/v1$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base || !key) throw new Error("Usage storage not configured");
  const response = await fetch(base + "/rest/v1/" + path, {
    method: "POST", cache: "no-store", signal: AbortSignal.timeout(2500),
    headers: { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error("Usage storage unavailable");
  return response;
}

export async function totals() {
  return (await post("rpc/pricebook_totals", {})).json();
}

export function usageRow(result: ResponseUsage, requested: string, stage: "questions" | "search") {
  const searches = result.output?.filter(o => o.type === "web_search_call").length ?? 0;
  const model = result.model || requested;
  const u = result.usage;
  const cached = u?.input_tokens_details?.cached_tokens ?? 0;
  // Standard short-context rates per million tokens. Unknown pricing stays unpriced.
  const usd = u && /^gpt-6-luna(-\d{4}-\d\d-\d\d)?$/.test(model) && u.input_tokens <= 128000
    ? searches * 0.01 + ((u.input_tokens - cached) * 0.1 + cached * 0.01 + u.output_tokens * 0.5) / 1e6
    : null;
  return { id: result.id, model, stage, searches, usd };
}

export async function recordCost(row: ReturnType<typeof usageRow>, visible: boolean) {
  try {
    await post("pricebook_usage", row);
    if (visible) return { last: row.usd, ...await totals() };
  } catch {
    console.warn("Pricebook usage storage unavailable");
    if (visible) return { last: row.usd, unavailable: true };
  }
}
