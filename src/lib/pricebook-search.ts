import type { PricebookEntry } from "./pricebook";

export function normalize(value: string) {
  return value.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9а-яё]+/g, " ").trim()
    .replace(/\bwhirpool\b/g, "whirlpool").replace(/\bsub zero\b/g, "subzero")
    .replace(/\b(?:general electric)\b/g, "ge");
}

const machines = {
  Washer: /\b(?:washers?|washing machine)\b|стирал[а-яё]*/,
  Dryer: /\bdryers?\b|сушил[а-яё]*/,
  Refrigerator: /\b(?:refrigerators?|fridges?)\b|холодиль[а-яё]*/,
  Dishwasher: /\bdishwasher\b|посудомо[а-яё]*/,
  Oven: /\b(?:oven|range|stove|cooktop)\b(?! hood)|духов[а-яё]*|плит[а-яё]*/,
  Microwave: /\bmicrowave\b|микроволн[а-яё]*/,
  Freezer: /\bfreezer\b|морозил[а-яё]*/,
};
export const appliances = Object.keys(machines);
export const symptomOptions: Record<string, string[]> = {
  Washer: ["Not draining", "Not spinning", "Leaking", "No power", "Loud noise", "Not filling"],
  Dryer: ["No heat", "Not starting", "Not spinning", "Overheating", "Loud noise", "Slow drying"],
  Refrigerator: ["Not cooling", "Leaking", "No ice", "Loud noise", "No power", "Frost buildup"],
  Dishwasher: ["Not draining", "Not cleaning", "Leaking", "Not starting", "Not filling", "Not drying"],
  Oven: ["No heat", "Uneven heat", "Burner not lighting", "Overheating", "No power", "Door stuck"],
  Freezer: ["Not freezing", "Frost buildup", "Leaking", "Loud noise", "No power", "Door not sealing"],
};

const symptoms: [RegExp, RegExp][] = [
  [/slow drying|takes too long to dry/, /vent|duct|blower|heater|element|moisture sensor/],
  [/frost buildup|ice build ?up/, /defrost|gasket|door seal|evap fan/],
  [/not freezing|wont freeze/, /compressor|evap fan|thermostat|defrost/],
  [/door not sealing/, /gasket|door seal|hinge/],
  [/not cleaning|poor cleaning/, /spray arm|circulation pump|wash pump|filter/],
  [/not drying/, /heater|heating element|vent|drying fan/],
  [/uneven heat(?:ing)?/, /element|temperature sensor|convection fan|thermostat/],
  [/burner not lighting/, /burner|spark|ignit/],
  [/door stuck/, /door lock|latch|hinge/],
  [/\b(?:(?:not|wont|doesnt|no) drain(?:ing)?|5c|5e)\b|не слива[а-яё]*/, /drain pump|drain hose/],
  [/\b(?:no|not|wont|doesnt) heat(?:ing)?\b|не греет/, /heater|heating|element|fuse|ignit/],
  [/\b(?:no|not|wont|doesnt) cool(?:ing)?\b|не холод[а-яё]*|не охлаж[а-яё]*/, /compressor|evap fan|condenser fan/],
  [/\bleak(?:ing|s)?\b|теч[её]т/, /gasket|door seal|hose|inlet valve|bellows|valve water fill|water filter housing|drain line/],
  [/\b(?:no|not|wont|doesnt) spin(?:ning)?\b|не отжима[а-яё]*/, /belt|drive motor|lid switch|clutch|door lid lock/],
  [/no power|не включается/, /control board|board control|power supply|fuse|door switch|lid switch|control electronic/],
  [/not starting|wont start/, /control board|board control|power supply|fuse|door switch|lid switch|control electronic|start switch|drive motor/],
  [/loud noise|noisy|шумит/, /pulley|puley|bearing|rollers|suspension|fan motor|idler|blower|clutch/],
  [/not filling|wont fill|не набирает воду/, /valve water fill|inlet valve|pressure sensor/],
  [/overheating|перегрев/, /thermostat|thermistor|fuse/],
  [/no ice|not making ice/, /i m assy|i m valve|ice maker/],
];

export function indexPrices(entries: PricebookEntry[]) {
  const brands = new Set<string>();
  const rows = entries.map(entry => {
    const group = entry.brandGroup.split("/").map(b => b.trim().replace(/ Built-In$/i, "")).filter(Boolean);
    group.forEach(b => brands.add(b));
    const name = normalize(entry.name);
    const device = normalize(entry.subcategory || entry.name);
    const devices = Object.entries(machines).filter(([, re]) => re.test(device)).map(([key]) => key);
    const search = normalize([entry.name, entry.category, entry.subcategory, entry.brandGroup, entry.description].join(" "));
    return { entry, group, devices, name, search };
  });
  return { rows, brands: [...brands].sort() };
}

export function parseLookup(text: string, brands: string[]) {
  let rest = normalize(text);
  const appliance = Object.entries(machines).find(([, re]) => re.test(rest));
  if (appliance) rest = rest.replace(appliance[1], " ");
  const brand = brands.find(b => (" " + rest + " ").includes(" " + normalize(b) + " ") ||
    (b === "Sears Kenmore" && /\bkenmore\b/.test(rest)));
  if (brand) rest = rest.replace(normalize(brand) === "sears kenmore" ? /\b(?:sears )?kenmore\b/ : new RegExp("\\b"+normalize(brand)+"\\b"), " ");
  const symptom = symptoms.find(([re]) => re.test(rest));
  const part = rest.match(/\b(?:drain pump|ice maker|compressor|heating element|door seal|inlet valve|belt|igniter)\b/)?.[0];
  return { device: appliance?.[0] || "", brand: brand || "", symptom: symptom?.[1],
    hint: part || (symptom && rest.match(symptom[0])?.[0]) || "",
    words: (symptom ? rest.replace(symptom[0], " ") : rest).split(" ").filter(w => w && !/^(my|the|is|a|machine|не|стир.*|сушил.*|холодиль.*|посудомо.*|греется|ет|ает|ка|ная)$/.test(w)) };
}

export function displayPrice(price: string) {
  return "$" + Math.round(Number(price.replace(/[$,]/g, ""))).toLocaleString("en-US");
}
