import { servicePagesDirectory } from "@/content/service-pages";
import profiles from "./brand-profiles.json";
import catalog from "@/components/brand-pages/studio-products.json";
import repairGuides from "./brand-repair-guides.json";

export const brandServiceCategories = servicePagesDirectory.filter(
  (service) => service.slug !== "commercial-refrigerator-repair-charlotte-nc",
);

const references: Record<string, string> = {
  Samsung:
    "https://www.samsung.com/uk/support/home-appliances/how-to-resolve-a-5e-or-5c-error-code-on-a-washing-machine/",
  LG: "https://www.lg.com/us/support/help-library/lg-front-load-washeroe-error--20155610147406",
  Bosch: "https://www.bosch-home.com/us/owner-support/dishwashers/error-codes",
  Whirlpool:
    "https://producthelp.whirlpool.com/Laundry/Washers/Front_Load_Washers/Error_Codes/%2522F%2522_Error_Codes/F9_E1_-_Front_Load_Washer",
};
type BrandFaq = { question: string; answer: string; source?: string };
const guides: Record<
  string,
  { symptoms: Record<string, string>; faq: BrandFaq[] }
> = repairGuides;
const list = new Intl.ListFormat("en-US");
export const brandPages = profiles.map(
  ({ slug, name, logo, focus, tip, question, answer }) => {
    const types = catalog[name as keyof typeof catalog].products.map(
      (p) => p.type,
    );
    const services = list.format(types.map((t) => t.toLowerCase() + "s"));
    const heroTitle = name + " Appliance Repair in NC & SC";
    const metaDescription = `Request ${name} repair in Charlotte, Greensboro, Winston-Salem and nearby areas. Service for ${focus}. Check ZIP coverage.`;
    const guide = guides[name];
    const commonIssues = types.map((type) => ({
      title: name + " " + type.toLowerCase(),
      text: guide.symptoms[type],
    }));
    return {
      slug,
      name,
      logo,
      heroTitle,
      metaDescription,
      metaTitle: name + " Appliance Repair in NC & SC | DAPL",
      heroDescription: tip,
      commonIssues,
      faqs: [
        { question, answer, source: references[name] },
        ...guide.faq,
        {
          question: `Which ${name} appliances can I book?`,
          answer: `We take repair requests for ${name} ${services}. Share the model and installation type so we can confirm service for your unit.`,
        },
        {
          question: `Where can I request ${name} service?`,
          answer:
            "We serve the Charlotte area, including nearby South Carolina communities, and the Piedmont Triad around Greensboro and Winston-Salem. Use the city list to find local ZIP coverage. We confirm the route by street address.",
        },

        {
          question: `Can I request same-day ${name} repair?`,
          answer:
            "Call with your ZIP, appliance type and symptoms to check the route. A preferred time in the form is a request. We will confirm availability before the visit.",
        },
      ],
    };
  },
);
export type BrandPageContent = (typeof brandPages)[number];
export { brandPagesDirectory } from "./brand-directory";
export function getBrandPage(slug: string) {
  return brandPages.find((page) => page.slug === slug);
}
export function getBrandPageByName(name: string) {
  return brandPages.find((page) => page.name === name);
}
