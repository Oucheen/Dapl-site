export const marketCities = ["Charlotte", "Greensboro", "Winston-Salem", "High Point"];

type Offer = { company: string; url: string; low: number; high: number };
export type MarketReport = {
  repair: string;
  causes: string[];
  offers: Offer[];
  summary: null | { low: number; high: number; average: number; quotes: number[] };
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
  if (!Array.isArray(data.offers) || !Array.isArray(data.causes) || typeof data.repair !== "string") {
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
  const report: MarketReport = {
    repair: data.repair.slice(0, 100),
    causes: data.causes.filter((c: unknown) => typeof c === "string").slice(0, 3),
    offers, summary: null,
  };
  if (offers.length < 2) return report;

  const low = Math.min(...offers.map(o => o.low));
  const high = Math.max(...offers.map(o => o.high));
  const centers = offers.map(o => (o.low + o.high) / 2).sort((a,b) => a - b);
  const average = Math.round(centers.reduce((sum, n) => sum + n, 0) / centers.length);
  const median = (centers[Math.floor((centers.length - 1) / 2)] + centers[Math.floor(centers.length / 2)]) / 2;
  const quotes = [(low + median) / 2, median, (median + high) / 2]
    .map(n => Math.max(low, Math.min(high, Math.round(n / 5) * 5)));
  report.summary = { low, high, average, quotes };
  return report;
}
