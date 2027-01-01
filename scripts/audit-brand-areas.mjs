import { createRequire } from "node:module";
import parser from "next/dist/compiled/node-html-parser/index.js";
import assert from "node:assert/strict";
const require = createRequire(import.meta.url);
const guides = require("../src/content/brand-repair-guides.json");
const catalog = require("../src/components/brand-pages/studio-products.json");
const profiles = require("../src/content/brand-profiles.json");
const symptoms = new Set();
assert.equal(Object.keys(guides).length, 42);
for (const { name } of profiles) {
  const guide = guides[name];
  assert.deepEqual(
    Object.keys(guide.symptoms).sort(),
    catalog[name].products.map((p) => p.type).sort(),
  );
  for (const copy of Object.values(guide.symptoms)) {
    assert(copy && !symptoms.has(copy), name);
    symptoms.add(copy);
  }
}
const base = process.argv[2] || "http://127.0.0.1:3190",
  domain = "https://www.daplappliance.com";
const read = async (path) => {
  const r = await fetch(base + path, { redirect: "manual" });
  assert.equal(r.status, 200, path);
  assert.doesNotMatch(r.headers.get("x-robots-tag") || "", /noindex|nofollow/i);
  return r.text();
};
const all = [
  ...(await read("/sitemap.xml")).matchAll(/<loc>(.*?)<\/loc>/g),
].map((m) => new URL(m[1]).pathname);
const cities = all.filter((p) => p.startsWith("/appliance-repair-")),
  brands = all.filter((p) => p.startsWith("/brands/"));
assert.equal(cities.length, 51);
assert.equal(brands.length, 42);
const services = all.filter(p => /^\/[a-z-]+-repair-charlotte-nc$/.test(p) && !cities.includes(p));
assert.equal(services.length, 10);
const home = parser.parse(await read("/"));
const reviews = doc => doc.querySelector('main a[aria-label$="Google reviews"]')?.getAttribute("aria-label");
assert.ok(reviews(home));
const faq = home.querySelectorAll('script[type="application/ld+json"]').map(n => JSON.parse(n.rawText))
  .find(s => s["@type"] === "FAQPage");
for (const q of faq.mainEntity) {
  assert.ok(home.querySelector("#faq").text.includes(q.acceptedAnswer.text), q.name);
}
for (const path of services) {
  const doc = parser.parse(await read(path));
  assert.equal(reviews(doc), reviews(home), path);
  const schema = doc.querySelectorAll('script[type="application/ld+json"]').map(n => JSON.parse(n.rawText))
    .find(s => s["@type"] === "Service");
  assert.equal(schema.areaServed.length, cities.length, path);
  const type = schema.serviceType.replace(/ Repair$/, "");
  const expected = profiles.filter(b => catalog[b.name].products.some(p => p.type === type))
    .map(b => "/brands/" + b.slug).sort();
  const links = doc.querySelectorAll('main a[href^="/brands/"]').map(a => a.getAttribute("href")).sort();
  assert.deepEqual(links, expected, path);
}
const cityIssues = new Set(), cityAnswers = new Set();
const titles = new Set(),
  descs = new Set(),
  heads = new Set(),
  errors = [];
for (const path of [...cities, ...brands]) {
  try {
    const isBrand = brands.includes(path),
      doc = parser.parse(await read(path)),
      find = (s) => doc.querySelector(s),
      many = (s) => doc.querySelectorAll(s);
    assert.equal(many("h1").length, 1);
    assert.equal(
      find("link[rel=canonical]").getAttribute("href"),
      domain + path,
    );
    assert.equal(
      find('meta[property="og:url"]').getAttribute("content"),
      domain + path,
    );
    assert.doesNotMatch(
      find("meta[name=robots]")?.getAttribute("content") || "",
      /noindex|nofollow/i,
    );
    for (const [set, v] of [
      [titles, find("title").text],
      [descs, find("meta[name=description]").getAttribute("content")],
      [heads, find("h1").text],
    ]) {
      assert(v && !set.has(v), v);
      set.add(v);
    }
    if (!isBrand) {
      const targets = new Set(many("main a[href]").map(a => a.getAttribute("href")));
      for (const service of services) {
        assert.ok(targets.has(service + "#area=" + path.slice(1)), service);
      }
    }
    const links = many(isBrand ? "#local-cities a" : "#local-brands a").map(
      (a) => a.getAttribute("href"),
    );
    const expected = isBrand
      ? cities
      : brands.map((b) => b + "#area=" + path.slice(1));
    assert.equal(links.length, expected.length);
    assert(
      expected.every((x) => links.includes(x)),
      links[0],
    );
    const ld = many('script[type="application/ld+json"]').map((x) =>
        JSON.parse(x.rawText),
      ),
      svc = ld.find((x) => x["@type"] === "Service"),
      faq = ld.find((x) => x["@type"] === "FAQPage");
    assert.equal(svc.url, domain + path);
    assert(ld.some((x) => x["@type"] === "BreadcrumbList"));
    if (!isBrand) {
      const city = find("h1").text.split("in ").pop().split(",")[0].trim();
      const signature = parts => parts.join(" ").replaceAll(city, "{city}").replace(/\s+/g, " ").toLowerCase();
      const cards = many("main article").slice(0, 6).map(a => a.text);
      assert(cards.length >= 3, "Missing local repair examples");
      assert(faq.mainEntity.length >= 3, "Missing local FAQ");
      for (const item of faq.mainEntity) {
        assert(find("main").text.includes(item.acceptedAnswer.text), item.name);
      }
      for (const [set, parts] of [[cityIssues, cards], [cityAnswers, faq.mainEntity.map(q => q.acceptedAnswer.text)]]) {
        const key = signature(parts);
        assert(!set.has(key), "Repeated city content block");
        set.add(key);
      }
    }
    if (isBrand) {
      assert.equal(svc.areaServed.length, 51);
      const profile = profiles.find((p) => path.endsWith("/" + p.slug));
      const guide = guides[profile.name];
      assert.equal(faq.mainEntity.length, 3 + guide.faq.length);
      assert.equal(
        new Set(faq.mainEntity.map((q) => q.name)).size,
        faq.mainEntity.length,
      );
      assert(find('main details a[href^="https://"]'));
      for (const copy of Object.values(guide.symptoms))
        assert(find("main").text.includes(copy), copy);
      for (const f of faq.mainEntity) {
        assert(find("main").text.includes(f.name));
        assert(find("main").text.includes(f.acceptedAnswer.text));
      }
      if (/scotsman|hoshizaki|wolf-/.test(path))
        assert.doesNotMatch(
          many("main article,main details")
            .map((e) => e.text)
            .join(" "),
          /\bwasher\b|\bdryer\b/i,
        );
    }
  } catch (e) {
    errors.push([path, e.message.slice(0, 150)]);
  }
}
console.log({
  cityIssues: cityIssues.size,
  cityAnswers: cityAnswers.size,
  services: services.length,
  cities: cities.length,
  brands: brands.length,
  titles: titles.size,
  descriptions: descs.size,
  errors: errors.length,
  examples: errors.slice(0, 4),
});
if (errors.length) process.exitCode = 1;
