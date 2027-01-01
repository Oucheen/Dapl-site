import products from "../brand-pages/studio-products.json";
import { issues } from "../sections/repair-request";

const artwork: Record<string, [string, string, string?]> = {
  Refrigerator: ["samsung-refrigerator", "Frost buildup"],
  Washer: ["lg-washer", "Won’t fill"],
  Dryer: ["lg-dryer", "Drum won’t turn"],
  Dishwasher: ["bosch-dishwasher", "Unusual noise"],
  Oven: ["ge-oven", "Won’t start"],
  Cooktop: ["ge-cooktop", "Won’t turn on"],
  Freezer: ["frigidaire-freezer", "Door seal issue"],
  "Ice Machine": ["whirlpool-ice-machine", "Ice tastes bad"],
  "Wine Cooler": ["kitchenaid-wine-cooler", "Frost buildup", "Door seal issue"],
  "Commercial Refrigerator": ["", "Door seal issue"],
};

export function serviceModel(appliance: string, fallbackImage: string) {
  const [file, ...extra] = artwork[appliance];
  const brands = Object.entries(products)
    .filter(([, brand]) => brand.products.some(item => item.type === appliance))
    .map(([name]) => name);
  return {
    brands,
    image: file ? "/brand-studio/" + file + ".webp" : fallbackImage,
    symptoms: [...issues[appliance].map(issue => issue === "Installation" ? "Control issue" : issue), ...extra.filter((s): s is string => !!s)],
  };
}
