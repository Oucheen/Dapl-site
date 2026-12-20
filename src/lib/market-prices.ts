type Repair = { name: string; low: number; high: number };
type Offer = { company: string; url: string; low: number; high: number };
export const partKinds = ["OEM", "Aftermarket", "Used OEM"] as const;
type Listing = {
  partNumber: string; kind: typeof partKinds[number]; price: number; url: string; fitUrl: string;
  shipping: number | null; warranty: string; total: number;
};
export type MarketReport = {
  repairAdvice?: string;
  questions: string[];
  needsDiagnosis: boolean;
  listings: Listing[];
  partsRange: { low: number; high: number } | null;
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

function mentionsPrice(text: string, amount: number) {
  return [...String(text).replace(/,/g, "").matchAll(/\$\s*(\d+(?:\.\d{1,2})?)(?!\d|\.\d)/g)]
    .some(m => Number(m[1]) === amount);
}

function partListings(rows: unknown, model: string, sources: Set<string>, labor: number, repair: string): Listing[] {
  if (!model || !Array.isArray(rows)) return [];
  const listings: Listing[] = [];
  const escaped = model.replace(/[.*+?^$()|[\]\\]/g, "\\$&");
  const exactModel = new RegExp("(^|[^A-Z0-9])" + escaped + "(?![A-Z0-9]|[-/][A-Z0-9])", "i");
  for (const row of rows) {
    if (row?.modelNumber?.toUpperCase?.() !== model || !exactModel.test(row.fitEvidence)) continue;
    if (!partKinds.includes(row.kind) || !/^[A-Z0-9][A-Z0-9._/-]{2,39}$/i.test(row.partNumber || "")) continue;
    const condition = String(row.conditionEvidence || "");
    const evidence = [condition, row.priceEvidence, row.fitEvidence].join(" ");
    if (!condition || /untested|not tested|not working|non[- ]?working|for parts|as[- ]is|defective|broken|refurbished|sold out|out of stock|does not work|not functioning/i.test(evidence)) continue;
    if (row.kind === "Used OEM") {
      if (row.safetyCritical !== false || /gas valve|ignit|thermal|fuse|interlock|safety|pressure switch|high voltage|limit switch/i.test(repair)) continue;
      if (!/\b(oem|genuine|original)\b/i.test(condition) || !/\btested\b/i.test(condition) ||
          !/\b(works|working|functional|functioning|passed)\b/i.test(condition) ||
          /aftermarket|non[- ]?oem|not original|not genuine|not oem/i.test(condition)) continue;
    } else if (/\b(used|pre[- ]?owned)\b/i.test(condition)) continue;
    if (!Number.isFinite(row.price) || row.price <= 0 || row.price > 10000) continue;
    if (!mentionsPrice(row.priceEvidence, row.price)) continue;
    const url = sourceUrl(row.url);
    const fitUrl = sourceUrl(row.fitUrl);
    if (!url || !fitUrl || !sources.has(url) || !sources.has(fitUrl)) continue;
    if ([url, fitUrl].some(u => /(^|\.)daplappliance\.com$/i.test(new URL(u).hostname))) continue;
    if (listings.some(l => l.url === url)) continue;
    const shipping = row.shipping === 0 && /free (shipping|delivery)|ships free|\$0\.00/i.test(row.shippingEvidence)
      ? 0 : Number.isFinite(row.shipping) && row.shipping > 0 && row.shipping < 1000 &&
        mentionsPrice(row.shippingEvidence, row.shipping) ? row.shipping : null;
    const cents = Math.round(row.price * 100) + Math.round((shipping ?? 0) * 100);
    listings.push({
      url, fitUrl, partNumber: row.partNumber, kind: row.kind, price: row.price, shipping,
      warranty: typeof row.warranty === "string" ? row.warranty.trim().slice(0, 65) : "",
      total: labor + Math.ceil(cents / 500) * 5,
    });
  }
  // Prefer known delivered costs, then the lowest price in each category.
  return listings.sort((a,b) => Number(a.shipping === null) - Number(b.shipping === null) ||
    (a.price + (a.shipping ?? 0)) - (b.price + (b.shipping ?? 0)));
}

export function finalOutput(output: SearchOutput[]) {
  // Web search may emit progress messages before the structured final answer.
  const message = output.findLast(item => item.type === "message");
  const text = message?.content?.filter(p => p.type === "output_text").map(p => p.text).join("");
  if (!text) throw new Error("Missing final answer");
  return JSON.parse(text);
}

export function marketReport(output: SearchOutput[], modelNumber = ""): MarketReport {
  const sources = new Set<string>();
  for (const item of output) {
    if (item.type === "web_search_call") {
      for (const source of item.action?.sources ?? []) sources.add(sourceUrl(source.url));
    }
    if (item.type === "message") {
      for (const part of item.content ?? []) {
        for (const citation of part.annotations ?? []) {
          if (citation.url) sources.add(sourceUrl(citation.url));
        }
      }
    }
  }
  const data = finalOutput(output);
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
  const repairs: Repair[] = data.repairs.slice(0, 3).filter((r: Repair, index: number) => {
    const valid = typeof r?.name === "string" && r.name.trim() && Number.isFinite(r.low) &&
      Number.isFinite(r.high) && r.low >= 1 && r.low <= r.high && r.high <= 10000;
    if (!valid && !index) throw new Error("Invalid repair");
    return valid;
  }).map((r: Repair) => {
    return { name: r.name.trim().slice(0, 90), low: roundPrice(r.low), high: roundPrice(r.high) };
  });
  const parts = roundPrice(data.parts, true);
  const labor = roundPrice(data.labor);
  const standard = parts + labor;
  const primary = repairs[0];
  if (standard > 10000) throw new Error("Invalid total");
  // Keep the estimate inside its range after rounding the two components.
  const inconsistent = standard < primary.low - 5 || standard > primary.high + 5;
  primary.low = Math.min(standard, primary.low);
  primary.high = Math.max(standard, primary.high);
  const quotes = [roundPrice((primary.low + standard) / 2), standard, roundPrice((primary.high + standard) / 2)];
  const range = data.partsRange;
  const listings = parts ? partListings(data.listings, modelNumber, sources, labor, primary.name) : [];
  const oem = listings.find(l => l.kind === "OEM");
  if (oem) {
    primary.low = Math.min(primary.low, oem.total);
    primary.high = Math.max(primary.high, oem.total);
  }
  const overlapping = offers.filter(o => o.low <= primary.high && o.high >= primary.low);
  const questions = Array.isArray(data.questions) ? Array.from(new Set<string>(data.questions
    .filter((q: unknown) => typeof q === "string" && q.trim() && q.length <= 120))).slice(0, 3) : [];
  const needsDiagnosis = inconsistent || data.needsDiagnosis !== false || primary.high > primary.low * 2;
  const strongEvidence = overlapping.length >= 2 && (!parts || oem?.shipping != null);
  const partsRange = parts && !listings.length && Number.isFinite(range?.low) && Number.isFinite(range?.high) &&
    range.low >= 1 && range.high >= range.low && range.high <= 10000
    ? { low: roundPrice(range.low), high: roundPrice(range.high) } : null;
  return {
    listings, partsRange, questions, needsDiagnosis,
    repairs, parts, labor, quotes, offers,
    rationale: inconsistent ? "Parts and labor fall outside the initial range. Verify costs before quoting." : data.rationale.trim().slice(0, 220),
    repairAdvice: typeof data.repairAdvice === "string" ? data.repairAdvice.trim().slice(0, 200) : "",
    confidence: needsDiagnosis ? "Low" : strongEvidence ? "High" : overlapping.length || oem ? "Medium" : "Low",
  };
}
