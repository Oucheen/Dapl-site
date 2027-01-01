import { socialMetadata, createCitySchema } from "@/lib/public-seo";
import { getReviewSummary } from "@/lib/review-summary";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ServiceHero, ServiceBreadcrumbs, ServiceHeading } from "./service-hero";
import { serviceModel } from "./service-model";
import { localAreas, localBrands } from "@/content/local-directory";
import { LocalNavigation, RelatedBrandLink } from "../sections/local-navigation";
import { ContactSection } from "@/components/sections/contact-section";
import { Footer } from "@/components/sections/footer";
import { Header } from "@/components/sections/header";
import { RelatedServicesCarousel } from "@/components/service-pages/related-services-carousel";
import { FadeUp } from "@/components/ui/fade-up";
import { MobileStickyActions } from "@/components/ui/mobile-sticky-actions";
import { SectionHeading } from "@/components/ui/section-heading";
import { brandPagesDirectory, getBrandPageByName } from "@/content/brand-pages";
import { servicePagesDirectory, type ServicePageContent } from "@/content/service-pages";

const brandLogoMap = Object.fromEntries(
  brandPagesDirectory.map((brand) => [brand.name, brand.logo]),
);

const relatedServicePriorityMap: Record<string, string[]> = {
  "refrigerator-repair-charlotte-nc": [
    "freezer-repair-charlotte-nc",
    "wine-cooler-repair-charlotte-nc",
    "commercial-refrigerator-repair-charlotte-nc",
    "ice-machine-repair-charlotte-nc",
  ],
  "washer-repair-charlotte-nc": [
    "dryer-repair-charlotte-nc",
    "dishwasher-repair-charlotte-nc",
    "oven-repair-charlotte-nc",
  ],
  "dryer-repair-charlotte-nc": [
    "washer-repair-charlotte-nc",
    "dishwasher-repair-charlotte-nc",
    "oven-repair-charlotte-nc",
  ],
  "dishwasher-repair-charlotte-nc": [
    "washer-repair-charlotte-nc",
    "dryer-repair-charlotte-nc",
    "cooktop-repair-charlotte-nc",
    "oven-repair-charlotte-nc",
  ],
  "oven-repair-charlotte-nc": [
    "cooktop-repair-charlotte-nc",
    "dishwasher-repair-charlotte-nc",
    "washer-repair-charlotte-nc",
  ],
  "cooktop-repair-charlotte-nc": [
    "oven-repair-charlotte-nc",
    "dishwasher-repair-charlotte-nc",
    "refrigerator-repair-charlotte-nc",
  ],
  "freezer-repair-charlotte-nc": [
    "refrigerator-repair-charlotte-nc",
    "wine-cooler-repair-charlotte-nc",
    "commercial-refrigerator-repair-charlotte-nc",
    "ice-machine-repair-charlotte-nc",
  ],
  "ice-machine-repair-charlotte-nc": [
    "refrigerator-repair-charlotte-nc",
    "freezer-repair-charlotte-nc",
    "commercial-refrigerator-repair-charlotte-nc",
    "wine-cooler-repair-charlotte-nc",
  ],
  "wine-cooler-repair-charlotte-nc": [
    "refrigerator-repair-charlotte-nc",
    "freezer-repair-charlotte-nc",
    "commercial-refrigerator-repair-charlotte-nc",
    "ice-machine-repair-charlotte-nc",
  ],
  "commercial-refrigerator-repair-charlotte-nc": [
    "refrigerator-repair-charlotte-nc",
    "freezer-repair-charlotte-nc",
    "ice-machine-repair-charlotte-nc",
    "wine-cooler-repair-charlotte-nc",
  ],
};


type ServicePageTemplateProps = {
  page: ServicePageContent;
  bookingEyebrow: string;
  bookingTitle: string;
  bookingDescription: string;
  bookingSource: string;
  bookingSuccessMessage: string;
};

export function buildServicePageMetadata(page: ServicePageContent): Metadata {
  return {
    title: page.metaTitle,
    description: page.metaDescription,
    keywords: page.keywords,
    alternates: {
      canonical: `/${page.slug}`,
    },
    ...socialMetadata({
      title: page.metaTitle,
      description: page.metaDescription,
      url: `/${page.slug}`,
    }),
  };
}

export async function ServicePageTemplate({
  page,
  bookingEyebrow,
  bookingTitle,
  bookingDescription,
  bookingSource,
  bookingSuccessMessage,
}: ServicePageTemplateProps) {
  const { rating, reviewCount } = await getReviewSummary();
  const serviceLabel = `${page.applianceName} Repair`;
  const applianceLower = page.applianceName.toLowerCase();
  const brandSectionDescription =
    page.applianceName === "Commercial Refrigerator"
      ? "For commercial service in {city}, share the manufacturer, model number and temperature issue. We’ll confirm whether we can service your unit before booking."
      : `We work on many common household ${applianceLower} brands found across {city} homes.`;
  const model = serviceModel(page.applianceName, page.image);
  const brands = model.brands;
  const faqs = page.faqs.map(item => ({
    ...item,
    question: item.question.replace(" in Charlotte?", " in my area?"),
  }));
  const coverageCopy = "We cover Greater Charlotte and the Piedmont Triad. Availability depends on the service address and route.";
  const description = page.heroDescription.split(" DAPL Appliance Repair serves")[0];
  const coverage = localAreas.map(({ city, state }) => createCitySchema(city, state));
  const featuredBrands = brands.slice(0, 12);
  const additionalBrandCount = Math.max(brands.length - featuredBrands.length, 0);
  const preferredRelatedSlugs = relatedServicePriorityMap[page.slug] ?? [];
  const relatedServices = servicePagesDirectory
    .filter((item) => item.slug !== page.slug)
    .sort((left, right) => {
      const leftIndex = preferredRelatedSlugs.indexOf(left.slug);
      const rightIndex = preferredRelatedSlugs.indexOf(right.slug);

      if (leftIndex !== -1 && rightIndex !== -1) {
        return leftIndex - rightIndex;
      }

      if (leftIndex !== -1) {
        return -1;
      }

      if (rightIndex !== -1) {
        return 1;
      }

      return left.applianceName.localeCompare(right.applianceName);
    });

  const serviceSchema = {
    "@context": "https://schema.org",
    "@type": "Service",
    name: serviceLabel,
    serviceType: serviceLabel,
    provider: {
      "@type": "LocalBusiness",
      name: "DAPL Appliance Repair",
      telephone: "+1-980-393-6588",
      url: "https://www.daplappliance.com",
      areaServed: ["Greater Charlotte", "Piedmont Triad"],
    },
    areaServed: coverage,
    description: description + " " + coverageCopy,
    url: `https://www.daplappliance.com/${page.slug}`,
  };

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: "https://www.daplappliance.com/",
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Appliance Repair Charlotte, NC",
        item: "https://www.daplappliance.com/appliance-repair-charlotte-nc",
      },
      {
        "@type": "ListItem",
        position: 3,
        name: serviceLabel,
        item: `https://www.daplappliance.com/${page.slug}`,
      },
    ],
  };

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };

  return (
    <LocalNavigation key={page.slug} areas={localAreas} brands={localBrands}>
    <div className="min-h-screen bg-background pb-20 text-foreground sm:pb-0">
      <Header logoHref="/" />
      <main>
        <ServiceBreadcrumbs label={serviceLabel} />

        <ServiceHero rating={rating} reviewCount={reviewCount} appliance={page.applianceName} slug={page.slug} {...model} />
        <MobileStickyActions afterHero />

        <section id="details" className="bg-background py-16 sm:py-20">
          <div className="container-shell">
            <FadeUp>
              <ServiceHeading
                eyebrow={`Common ${page.applianceName} Problems`}
                title="What we help fix"
                description={description + " Enter your ZIP to check service in {location}. " + coverageCopy}
              />
            </FadeUp>
            <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {page.commonIssues.map((issue, index) => (
                <FadeUp key={issue.title} delay={index * 0.05}>
                  <article className="flex h-full flex-col rounded-2xl border border-border bg-surface p-6 shadow-sm">
                    <h3 className="text-lg font-bold text-primary">{issue.title}</h3>
                    <p className="mt-3 text-sm leading-7 text-muted">
                      {issue.text}
                    </p>
                  </article>
                </FadeUp>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-[#f2f5f9] py-16 sm:py-20">
          <div className="container-shell">
            <FadeUp>
              <ServiceHeading
                eyebrow="Brands We Service"
                title={brands.length ? "Major brands we work on" : "Check your commercial refrigerator model"}
                description={brandSectionDescription}
              />
            </FadeUp>
            {brands.length ? (
              <div className="mt-8 grid grid-cols-2 gap-3 sm:mt-10 sm:gap-4 lg:grid-cols-4">
                {featuredBrands.map((brand, index) => {
                  const brandPage = getBrandPageByName(brand);
                  if (!brandPage) return null;

                  return (
                    <FadeUp key={brand} delay={index * 0.05}>
                      <RelatedBrandLink
                        slug={brandPage.slug}
                        className="flex h-full min-h-[88px] items-center justify-center rounded-xl border border-border bg-white px-4 py-4 shadow-sm transition hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-md sm:min-h-[128px] sm:rounded-2xl sm:px-5 sm:py-5"
                      >
                        {brandLogoMap[brand] ? (
                          <Image
                            src={brandLogoMap[brand]}
                            alt={`${brand} logo`}
                            width={180}
                            height={64}
                            className="max-h-18 w-full object-contain sm:max-h-14"
                            unoptimized
                          />
                        ) : (
                          <span className="text-center text-sm font-semibold text-foreground">
                            {brand}
                          </span>
                        )}
                      </RelatedBrandLink>
                    </FadeUp>
                  );
                })}
              </div>
            ) : (
              <div className="mt-6 text-center">
                <a href="#contact" className="font-bold text-primary underline underline-offset-4">
                  Request a model check
                </a>
              </div>
            )}
            {additionalBrandCount > 0 ? (
              <FadeUp delay={0.2} className="mt-8 text-center">
                <details>
                  <summary className="cursor-pointer font-semibold text-primary">
                    See {additionalBrandCount} more {applianceLower} brands
                  </summary>
                  <div className="mt-4 flex flex-wrap justify-center gap-4">
                    {brands.slice(12).map(name => {
                      const brand = getBrandPageByName(name);
                      return brand && (
                        <RelatedBrandLink key={brand.slug} slug={brand.slug} className="text-primary underline">
                          {name}
                        </RelatedBrandLink>
                      );
                    })}
                  </div>
                </details>
              </FadeUp>
            ) : null}
          </div>
        </section>

        <section className="bg-background py-16 sm:py-20">
          <div className="container-shell">
            <FadeUp>
              <SectionHeading
                eyebrow="How Service Works"
                title={`What to expect when you book ${applianceLower} repair`}
                description={`We keep the process simple, responsive, and focused on helping you understand the condition of your ${applianceLower}.`}
              />
            </FadeUp>
            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {page.process.map((step, index) => (
                <FadeUp key={step.title} delay={index * 0.08}>
                  <article className="flex h-full min-h-[220px] flex-col rounded-2xl border border-border bg-surface p-6 shadow-sm">
                    <p className="text-xs font-bold uppercase tracking-[0.22em] text-accent">
                      Step {index + 1}
                    </p>
                    <h3 className="mt-3 text-lg font-bold text-primary">{step.title}</h3>
                    <p className="mt-3 text-sm leading-7 text-muted">{step.text}</p>
                  </article>
                </FadeUp>
              ))}
            </div>
          </div>
        </section>

        <section id="faq" className="bg-[#f2f5f9] py-16 sm:py-20">
          <div className="container-shell">
            <FadeUp>
              <ServiceHeading
                eyebrow={`${page.applianceName} Repair FAQ`}
                title="Questions {city} customers often ask"
                description="A few quick answers before you book your service call."
              />
            </FadeUp>
            <div className="mx-auto mt-10 max-w-4xl space-y-4">
              {faqs.map((item, index) => (
                <FadeUp key={item.question} delay={index * 0.05}>
                  <details className="group rounded-2xl border border-border bg-white p-5 shadow-sm">
                    <summary className="cursor-pointer list-none text-left text-base font-semibold text-foreground marker:hidden">
                      <span className="flex items-center justify-between gap-4">
                        {item.question}
                        <span className="text-primary transition group-open:rotate-45">+</span>
                      </span>
                    </summary>
                    <p className="mt-4 text-sm leading-7 text-muted">{item.answer}</p>
                  </details>
                </FadeUp>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-background py-16 sm:py-20">
          <div className="container-shell">
            <FadeUp>
              <SectionHeading
                eyebrow="Related Repair Services"
                title="Explore more appliance repair pages"
                description="If you are comparing problems across appliances or browsing another service need, you can keep going through the full set of service pages here."
              />
            </FadeUp>
            <RelatedServicesCarousel items={relatedServices} />
          </div>
        </section>

        <ContactSection
          eyebrow={bookingEyebrow}
          title={bookingTitle.replace(" in Charlotte, NC", "")}
          description={bookingDescription}
          source={bookingSource}
          defaultAppliance={page.applianceName}
          successMessage={bookingSuccessMessage}
        />

        <section className="bg-primary py-16 text-primary-foreground">
          <div className="container-shell flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-white/75">
                Continue Browsing
              </p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight">
                Need a different appliance service?
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-7 text-white/85 sm:text-base">
                You can return to the main page to see all appliance categories, brand coverage,
                current offers, and additional service information.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link
                href="/#appliances"
                className="inline-flex items-center justify-center rounded-full bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground transition hover:brightness-95"
              >
                View All Appliances
              </Link>
              <Link
                href="/#brands"
                className="inline-flex items-center justify-center rounded-full border border-white/30 bg-white/10 px-6 py-3 text-sm font-semibold text-primary-foreground transition hover:bg-white/15"
              >
                See Brand Coverage
              </Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(serviceSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />
    </div>
    </LocalNavigation>
  );
}
