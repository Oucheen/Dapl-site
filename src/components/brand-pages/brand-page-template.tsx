import { localBrands, localAreas } from "@/content/local-directory";
import {
  LocalCarousel,
  LocalNavigation, LocalServiceLink,
  RelatedBrandLink,
} from "@/components/sections/local-navigation";
import { socialMetadata, createCitySchema } from "@/lib/public-seo";
import type { Metadata } from "next";
import Image from "next/image";
import catalog from "./studio-products.json";
import { BrandStudio } from "./brand-studio";
import Link from "next/link";
import { ContactSection } from "@/components/sections/contact-section";
import { Footer } from "@/components/sections/footer";
import { Header } from "@/components/sections/header";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { FadeUp } from "@/components/ui/fade-up";
import { SectionHeading } from "@/components/ui/section-heading";
import {
  brandPagesDirectory,
  brandServiceCategories,
  type BrandPageContent,
} from "@/content/brand-pages";
import { getServiceCategoryCardDescription } from "@/content/service-pages";

type BrandPageTemplateProps = {
  page: BrandPageContent;
};

function jsonLd(data: Record<string, unknown>) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function buildBrandMetadata(page: BrandPageContent): Metadata {
  return {
    title: page.metaTitle,
    description: page.metaDescription,
    alternates: {
      canonical: `/brands/${page.slug}`,
    },
    ...socialMetadata({
      title: page.metaTitle,
      description: page.metaDescription,
      url: `/brands/${page.slug}`,
    }),
  };
}

export function BrandPageTemplate({ page }: BrandPageTemplateProps) {
  const studio = catalog[page.name as keyof typeof catalog];
  const services = studio.products.map(
    ({ type }) =>
      brandServiceCategories.find((service) => service.applianceName === type)!,
  );
  const brandUrl = `https://www.daplappliance.com/brands/${page.slug}`;
  const relatedBrands = brandPagesDirectory.filter(
    (brand) => brand.slug !== page.slug,
  );

  const serviceSchema = {
    "@context": "https://schema.org",
    "@type": "Service",
    name: page.heroTitle,
    serviceType: `${page.name} Appliance Repair`,
    provider: {
      "@type": "LocalBusiness",
      name: "DAPL Appliance Repair",
      telephone: "+1-980-393-6588",
      url: "https://www.daplappliance.com",
      address: {
        "@type": "PostalAddress",
        streetAddress: "9401 Peckham Rye Rd",
        addressLocality: "Mint Hill",
        addressRegion: "NC",
        postalCode: "28227",
        addressCountry: "US",
      },
    },
    areaServed: localAreas.map((area) =>
      createCitySchema(area.city, area.state),
    ),
    brand: {
      "@type": "Brand",
      name: page.name,
    },
    description: page.metaDescription,
    url: brandUrl,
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
        name: `${page.name} Appliance Repair`,
        item: brandUrl,
      },
    ],
  };

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: page.faqs.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <LocalNavigation key={page.slug} areas={localAreas} brands={localBrands}>
        <Header logoHref="/" />
        <main>
          <Breadcrumbs
            items={[
              { label: "Home", href: "/" },
              { label: "Brands" },
              { label: `${page.name} Appliance Repair` },
            ]}
          />

          <BrandStudio name={page.name} slug={page.slug} {...studio} />
          <LocalCarousel brand={page.name} />

          <section className="bg-background py-20">
            <div className="container-shell">
              <FadeUp>
                <SectionHeading
                  eyebrow={`${page.name} Repair Services`}
                  title={`Common ${page.name} repair requests`}
                  description={page.heroDescription}
                />
              </FadeUp>

              <div className="mt-10 grid justify-center gap-5 [grid-template-columns:repeat(auto-fit,minmax(min(325px,100%),1fr))]">
                {page.commonIssues.map((issue, index) => (
                  <FadeUp key={issue.title} delay={index * 0.04}>
                    <article className="flex h-full flex-col rounded-2xl border border-border bg-surface p-6 shadow-sm">
                      <h3 className="text-lg font-bold text-primary">
                        {issue.title}
                      </h3>
                      <p className="mt-3 text-sm leading-7 text-muted">
                        {issue.text}
                      </p>
                    </article>
                  </FadeUp>
                ))}
              </div>
            </div>
            <p className="container-shell mt-9 text-center text-sm leading-7 text-muted">
              DAPL provides independent {page.name} service in the{" "}
              <Link
                href="/appliance-repair-charlotte-nc"
                className="font-semibold text-primary underline"
              >
                Charlotte area
              </Link>
              ,{" "}
              <Link
                href="/appliance-repair-greensboro-nc"
                className="font-semibold text-primary underline"
              >
                Greensboro
              </Link>
              ,{" "}
              <Link
                href="/appliance-repair-winston-salem-nc"
                className="font-semibold text-primary underline"
              >
                Winston-Salem
              </Link>{" "}
              and nearby communities. Confirm your street address when
              scheduling.
            </p>
          </section>

          <section className="bg-[#f2f5f9] py-20">
            <div className="container-shell">
              <FadeUp>
                <SectionHeading
                  eyebrow="Appliance Categories"
                  title={`${page.name} appliance categories we can review`}
                  description={`Choose a service for ${page.name} repair details, common symptoms, and scheduling.`}
                />
              </FadeUp>

              <div className="mt-10 grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr))]">
                {services.map((service, index) => (
                  <FadeUp key={service.slug} delay={index * 0.03}>
                    <LocalServiceLink slug={service.slug}
                      className="flex h-full min-h-[150px] flex-col rounded-2xl border border-border bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-md"
                    >
                      <span className="text-[0.68rem] font-bold uppercase tracking-[0.22em] text-accent">
                        {page.name}
                      </span>
                      <span className="mt-3 text-base font-bold text-primary">
                        {service.applianceName} Repair
                      </span>
                      <span className="mt-3 text-sm leading-6 text-muted">
                        {getServiceCategoryCardDescription(
                          service.applianceName,
                        )}
                      </span>
                    </LocalServiceLink>
                  </FadeUp>
                ))}
              </div>
            </div>
          </section>

          <section className="bg-background py-20">
            <div className="container-shell">
              <FadeUp>
                <SectionHeading
                  eyebrow="Related Brands"
                  title="Explore more brand repair pages"
                  description="Choose a different brand and keep your selected service area."
                />
              </FadeUp>

              <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {relatedBrands.slice(0, 4).map((brand, index) => (
                  <FadeUp key={brand.slug} delay={index * 0.04}>
                    <RelatedBrandLink
                      slug={brand.slug}
                      className="grid h-full min-h-32 place-items-center rounded-2xl border border-border bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-md"
                    >
                      <Image
                        src={brand.logo}
                        alt={`${brand.name} logo`}
                        width={190}
                        height={76}
                        className="max-h-16 w-full object-contain"
                        unoptimized
                      />
                      <span className="sr-only">
                        {brand.name} appliance repair
                      </span>
                    </RelatedBrandLink>
                  </FadeUp>
                ))}
              </div>
            </div>
          </section>

          <section className="bg-[#f2f5f9] py-20">
            <div className="container-shell">
              <FadeUp>
                <SectionHeading
                  eyebrow={`${page.name} Repair FAQ`}
                  title="Questions about your repair"
                  description={`A few quick answers before scheduling ${page.name} appliance service.`}
                />
              </FadeUp>

              <div className="mx-auto mt-10 max-w-4xl space-y-4">
                {page.faqs.map((item, index) => (
                  <FadeUp key={item.question} delay={index * 0.05}>
                    <details className="group rounded-2xl border border-border bg-white p-5 shadow-sm">
                      <summary className="cursor-pointer list-none text-left text-base font-semibold text-foreground marker:hidden">
                        <span className="flex items-center justify-between gap-4">
                          {item.question}
                          <span className="text-primary transition group-open:rotate-45">
                            +
                          </span>
                        </span>
                      </summary>
                      <p className="mt-4 text-sm leading-7 text-muted">
                        {item.answer}
                        {item.source && (
                          <>
                            {" "}
                            <a
                              href={item.source}
                              className="font-semibold text-primary underline"
                            >
                              {page.name} reference guide
                            </a>
                          </>
                        )}
                      </p>
                    </details>
                  </FadeUp>
                ))}
              </div>
            </div>
          </section>

          <ContactSection
            brandName={page.name}
            eyebrow={`Book ${page.name} Service`}
            title={`Schedule ${page.name} appliance repair`}
            description={`Tell us which ${page.name} appliance needs help, what symptoms you are seeing, and your service address.`}
            source={`${page.slug}-page`}
            successMessage="Thank you. Your request was sent and we will contact you soon."
          />
        </main>
        <Footer />
      </LocalNavigation>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(serviceSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(faqSchema) }}
      />
    </div>
  );
}
