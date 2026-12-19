type Repair = { name: string; low: number; high: number };
type Offer = { company: string; url: string; low: number; high: number };
export type MarketReport = {
  repairs: Repair[];
  rationale: string;
  parts: number;
  labor: number;
  confidence: "Low" | "Medium" | "High";
  quotes: number[];
  offers: Offer[];

};

function sourceUrl(raw: string) {
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" || url.username || url.password) return "";
    url.hash = "";
    url.searchParams.delete("utm_source");
    return url.href.replace(/\/$/, "");
  } catch {
    return "";
  }
}

type SearchOutput = {
  type: string;
  action?: { sources?: { url: string }[] };
  content?: { type: string; text: string; annotations?: { url?: string }[] }[];
};

function roundPrice(value: number, allowZero = false) {
  if (!Number.isFinite(value) || value < (allowZero ? 0 : 1) || value > 10000) {
    throw new Error("Invalid repair estimate");
  }
  return Math.max(allowZero ? 0 : 5, Math.round(value / 5) * 5);
}

export function marketReport(output: SearchOutput[]): MarketReport {
  const sources = new Set<string>();
  let text = "";
  for (const item of output) {
    if (item.type === "web_search_call") {
      for (const source of item.action?.sources ?? []) sources.add(sourceUrl(source.url));
    }
    if (item.type === "message") {
      for (const part of item.content ?? []) {
        if (part.type === "output_text") text += part.text;
        for (const citation of part.annotations ?? []) {
          if (citation.url) sources.add(sourceUrl(citation.url));
        }
      }
    }
  }
  const data = JSON.parse(text);
  if (!Array.isArray(data.offers) || !Array.isArray(data.repairs) || !data.repairs.length || typeof data.rationale !== "string") {
    throw new Error("Invalid market response");
  }

  const offers: Offer[] = [];
  const domains = new Set<string>();
  const companies = new Set<string>();
  for (const row of data.offers) {
    if (row?.basis !== "parts_and_labor" || typeof row.company !== "string") continue;
    const url = sourceUrl(row.url);
    if (!url || !sources.has(url)) continue;
    const domain = new URL(url).hostname.replace(/^www\./, "");
    const company = row.company.trim().slice(0, 75);
    const key = company.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (!key || domains.has(domain) || companies.has(key) || /(^|\.)daplappliance\.com$/.test(domain)) continue;
    if (!Number.isFinite(row.low) || !Number.isFinite(row.high) || row.low < 1 || row.high < row.low || row.high > 10000) continue;
    domains.add(domain);
    companies.add(key);
    offers.push({ company, url, low: Math.round(row.low), high: Math.round(row.high) });
    if (offers.length === 5) break;
  }
  const repairs: Repair[] = data.repairs.slice(0, 3).map((r: Repair) => {
    if (typeof r.name !== "string" || !r.name.trim() || r.low > r.high) throw new Error("Invalid repair");
    return { name: r.name.trim().slice(0, 90), low: roundPrice(r.low), high: roundPrice(r.high) };
  });
  const parts = roundPrice(data.parts, true);
  const labor = roundPrice(data.labor);
  const standard = parts + labor;
  const primary = repairs[0];
  if (standard > 10000) throw new Error("Invalid total");
  // Keep the estimate inside its range after rounding the two components.
  if (standard < primary.low - 5 || standard > primary.high + 5) throw new Error("Inconsistent total");
  primary.low = Math.min(standard, primary.low);
  primary.high = Math.max(standard, primary.high);
  const quotes = [roundPrice((primary.low + standard) / 2), standard, roundPrice((primary.high + standard) / 2)];
  const overlapping = offers.filter(o => o.low <= primary.high && o.high >= primary.low);
  return {
    repairs, parts, labor, quotes, offers,
    rationale: data.rationale.trim().slice(0, 220),
    confidence: overlapping.length >= 2 ? "High" : overlapping.length ? "Medium" : "Low",
  };
}
