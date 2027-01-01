import { socialMetadata, createCitySchema } from "@/lib/public-seo";
import { getReviewSummary } from "@/lib/review-summary";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ServiceHero, ServiceBreadcrumbs, ServiceHeading } from "./service-hero";
import { serviceModel } from "./service-model";
import { localAreas, localBrands } from "@/content/local-directory";
import { LocalNavigation } from "../sections/local-navigation";
import { ContactSection } from "@/components/sections/contact-section";
import { Footer } from "@/components/sections/footer";
import { Header } from "@/components/sections/header";
import { RelatedServicesCarousel } from "@/components/service-pages/related-services-carousel";
import { FadeUp } from "@/components/ui/fade-up";
import { MobileStickyActions } from "@/components/ui/mobile-sticky-actions";
import { SectionHeading } from "@/components/ui/section-heading";
import { brandPagesDirectory } from "@/content/brand-pages";
import { servicePagesDirectory, type ServicePageContent } from "@/content/service-pages";

import guides from "./service-guides.json";
import layout from "./service-explorer.module.css";
import { getPublicBlogPosts } from "@/content/blog-posts";
import { ArrowRight } from "lucide-react";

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
  const model = serviceModel(page.applianceName, page.image);
  const guide = guides[page.applianceName as keyof typeof guides];
  const logos = brandPagesDirectory.filter(b => model.brands.includes(b.name))
    .map(({ name, logo, slug }) => ({ name, logo, slug }));
  const posts = getPublicBlogPosts().filter(p => guide.articles.includes(p.slug));
  const general = ["Cooktop", "Commercial Refrigerator", "Ice Machine"].includes(page.applianceName);
  const decisionImage = general ? model.image : posts[0]?.image ?? model.image;
  const faqs = [...page.faqs.map(item => ({
    ...item,
    question: item.question.replace(" in Charlotte?", " in my area?"),
  })), ...guide.faq];
  const coverageCopy = "We cover Greater Charlotte and the Piedmont Triad. Availability depends on the service address and route.";
  const description = page.heroDescription.split(" DAPL Appliance Repair serves")[0];
  const coverage = localAreas.map(({ city, state }) => createCitySchema(city, state));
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

        <ServiceHero rating={rating} reviewCount={reviewCount} appliance={page.applianceName} slug={page.slug} {...model}
          data={{ guide, issues: page.commonIssues, logos, decisionImage }}
          coverage={coverageCopy} bookingTitle={bookingTitle.replace(" in Charlotte, NC", "")} bookingSource={bookingSource}
          fullRequest={<ContactSection serviceDetails eyebrow={bookingEyebrow}
            title={bookingTitle.replace(" in Charlotte, NC", "")} description={bookingDescription}
            source={bookingSource} defaultAppliance={page.applianceName} successMessage={bookingSuccessMessage} />}>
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

        {posts.length > 0 && (
          <section className={layout.guides}>
            <div className={layout.wrap}>
              <SectionHeading eyebrow="From the DAPL blog" title="More appliance care guides" />
              <div className={layout.articles}>
                {posts.map(p => (
                  <Link key={p.slug} href={"/blog/" + p.slug}>
                    <Image src={p.image} alt={p.imageAlt} width={640} height={360} sizes="(max-width: 700px) 100vw, 540px" />
                    <h3>{p.title}</h3>
                    <span>Read the guide <ArrowRight size={16} /></span>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}
        </ServiceHero>
        <MobileStickyActions afterHero />
        <section className="bg-background py-14">
          <div className={layout.wrap}>
            <SectionHeading eyebrow="Related services" title="Need another appliance repaired?" />
            <RelatedServicesCarousel items={relatedServices} />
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
