import { mkdirSync, writeFileSync } from "node:fs";
import parser from "next/dist/compiled/node-html-parser/index.js";

// Run npm run build, then npm start -- -H 127.0.0.1 -p 3177 in another terminal.
const origin = "https://www.daplappliance.com";
const local = "http://127.0.0.1:3177";
const exceptions = new Set(["/returning-customer-offer"]);
const issues = [], pages = [], images = {};
const report = (level, path, message) => issues.push({level, path, message});
const get = path => fetch(local + path, {redirect:"manual", signal:AbortSignal.timeout(20000)});
const sitemap = await get("/sitemap.xml");
if (!sitemap.ok) throw Error("Cannot load sitemap");
const paths = new Set();
for (const [,loc] of (await sitemap.text()).matchAll(/<loc>(.*?)<\/loc>/g)) {
  const url = new URL(loc);
  if (url.origin !== origin || paths.has(url.pathname)) report("ERROR",loc,"Invalid or duplicate sitemap entry");
  paths.add(url.pathname);
}
if (!paths.size) throw Error("Empty sitemap");
const robots = await (await get("/robots.txt")).text();
if (!robots.includes(origin+"/sitemap.xml") || /Disallow:\s*\//i.test(robots)) report("WARNING","/robots.txt","Review sitemap or exclusions");

const queue = new Set([...paths,...exceptions]);
for (const path of queue) {
  const error = msg => report("ERROR",path,msg);
  const warn = msg => report("WARNING",path,msg);
  const note = msg => report("NOTICE",path,msg);
  const res = await get(path);
  if (res.status !== 200) {
    error("HTTP "+res.status+" "+(res.headers.get("location")??""));
    continue;
  }
  const dom = parser.parse(await res.text());
  function one(selector,attr) {
    const nodes = dom.querySelectorAll(selector);
    const value = (attr ? nodes[0]?.getAttribute(attr) : nodes[0]?.text)?.trim();
    if (nodes.length !== 1 || !value) error(selector+" missing, empty or duplicated");
    return value ?? "";
  }
  const title = one("title");
  const description = one('meta[name="description"]',"content");
  const canonical = one('link[rel="canonical"]',"href");
  if (!URL.canParse(canonical) || new URL(canonical).href !== new URL(path,origin).href) error("Canonical "+canonical);
  if (title.length>60) warn("Title length "+title.length);
  if (description.length>160 || description.length<70) warn("Description length "+description.length);
  const lang = dom.querySelector("html")?.getAttribute("lang");
  if (lang !== "en-US") note("Language "+lang);
  const headings = dom.querySelectorAll("h1").map(h=>h.text.trim());
  if (headings.length!==1 || !headings[0]) warn("Check H1 count "+headings.length);
  const missing = dom.querySelectorAll("img").filter(i=>!i.hasAttribute("alt"));
  if (missing.length) warn("Missing alt "+missing.length);
  const header = res.headers.get("x-robots-tag");
  const directives = dom.querySelectorAll('meta[name="robots"],meta[name="googlebot"]').map(x=>x.getAttribute("content")).concat(header).join(" ").toLowerCase();
  const noindex = /\b(noindex|none)\b/.test(directives);
  const nofollow = /\b(nofollow|none)\b/.test(directives);
  if (noindex !== exceptions.has(path) || nofollow || (noindex && paths.has(path))) error("Robots "+directives);
  if (!paths.has(path) && !noindex) warn("Absent from sitemap");
  const social = {};
  for (const key of "og:title og:description og:type og:url og:image og:image:width og:image:height og:image:alt og:site_name og:locale twitter:card twitter:title twitter:description twitter:image twitter:image:alt".split(" ")) {
    const attr = key.startsWith("og:")?"property":"name";
    social[key] = one('meta['+attr+'="'+key+'"]',"content");
  }
  if (social["og:url"]!==canonical || social["og:type"]!==(path.startsWith("/blog/")?"article":"website") ||
      social["og:site_name"]!=="DAPL Appliance Repair" || social["og:locale"]!=="en_US" || social["twitter:card"]!=="summary_large_image") error("Social metadata mismatch");
  for (const src of new Set([social["og:image"],social["twitter:image"]])) {
    if (!src.startsWith(origin+"/")) { error("Invalid image URL "+src); continue; }
    if (!images[src]) {
      const r = await get(new URL(src).pathname);
      images[src] = {status:r.status,type:r.headers.get("content-type")};
      await r.body?.cancel();
    }
    if (images[src].status!==200 || !images[src].type?.startsWith("image/")) error("Image "+src);
  }
  const areas = new Set();
  const types = {}, blocks = new Set(), problems = new Set();
  function visit(obj) {
    if (!obj || typeof obj!=="object") return;
    const type = obj["@type"];
    if (type) types[type]=(types[type]??0)+1;
    if (type==="City" || type==="Place") {
      const region = obj.containedInPlace;
      if (!region || !["State","City"].includes(region["@type"])) problems.add("Missing geographical parent");
      areas.add(obj.name+" / "+region?.name);
    }
    if (type==="City" && ("addressRegion" in obj || "addressCountry" in obj)) problems.add("Invalid City address");
    if (type==="LocalBusiness" && obj.serviceType) problems.add("LocalBusiness serviceType");
    Object.values(obj).forEach(visit);
  }
  for (const s of dom.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      const obj=JSON.parse(s.rawText);
      const key=JSON.stringify(obj);
      if (blocks.has(key)) warn("Duplicate JSON-LD");
      blocks.add(key);
      visit(obj);
    } catch { error("Invalid JSON-LD"); }
  }
  problems.forEach(error);
  if (/localhost|127\.0\.0\.1|\.vercel\.app/i.test([canonical,...Object.values(social),...blocks].join(" "))) error("Nonproduction metadata");
  const links = {};
  const footer = new Set(dom.querySelectorAll("footer a[href]"));
  const headerLinks = new Set(dom.querySelectorAll("header a[href],nav a[href]"));
  for (const a of dom.querySelectorAll("a[href]")) {
    const href=a.getAttribute("href");
    if (!URL.canParse(href,origin+path)) {error("Invalid href "+href);continue;}
    const url=new URL(href,origin+path);
    if (/localhost|127\.0\.0\.1|\.vercel\.app/i.test(url.hostname)) error("Preview link "+href);
    if (!["www.daplappliance.com","daplappliance.com"].includes(url.hostname)) continue;
    const dest=url.pathname;
    if (url.origin!==origin || (dest!=="/" && dest.endsWith("/"))) warn("Noncanonical link "+href);
    if (dest===path) continue;
    if (/^\/(api|admin|tech|auth)(\/|$)/.test(dest)) { note("Out of scope "+dest); continue; }
    const rel=/\bnofollow\b/i.test(a.getAttribute("rel")??"");
    const link = links[dest] ??= {follow:0,nofollow:0,rel:0};
    link[nofollow||rel?"nofollow":"follow"]++;
    if (rel) link.rel++;
    const position = footer.has(a) ? "footer" : headerLinks.has(a) ? "navigation" : "body";
    link[position] = (link[position] ?? 0)+1;
    if (!/\.\w+$/.test(dest)) queue.add(dest);
    else note("File link "+dest);
  }
  pages.push({path,title,description,canonical,lang,headings,header,directives,social,types,areas:[...areas],links});
}
for (const p of pages) {
  for (const field of ["title","description"]) {
    if (pages.some(q=>q!==p && q[field]===p[field])) report("WARNING",p.path,"Duplicate "+field);
  }
  const sources=pages.filter(q=>q.links[p.path]);
  p.incoming=sources.length;
  if (!sources.length) report("NOTICE",p.path,"No incoming links");
  if (sources.some(q=>q.links[p.path].follow) && sources.some(q=>q.links[p.path].nofollow)) report("WARNING",p.path,"Mixed incoming");
}
const summary = Object.fromEntries(["ERROR","WARNING","NOTICE"].map(level=>[level,issues.filter(i=>i.level===level).length]));
summary.PASSED=pages.filter(p=>!issues.some(i=>i.path===p.path && i.level!=="NOTICE")).length;
mkdirSync("reports",{recursive:true});
writeFileSync("reports/seo-audit.json",JSON.stringify({summary,robots,images,issues,pages},null,2));
writeFileSync("reports/seo-audit.md",["# SEO audit",JSON.stringify(summary),"","PASSED counts pages without errors or warnings.","",...issues.map(i=>"- "+i.level+" "+i.path+" — "+i.message)].join("\n"));
console.log(pages.length,summary);
if (summary.ERROR) process.exitCode=1;
