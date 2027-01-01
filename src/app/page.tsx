import "./home.css";
import { createCitySchema } from "@/lib/public-seo";
import { HomeAreaProvider } from "@/components/sections/home-area";
import { AppliancesSection } from "@/components/sections/appliances";
import { BottomCtaSection } from "@/components/sections/bottom-cta";
import { ContactSection } from "@/components/sections/contact-section";
import { BrandsSection } from "@/components/sections/brands";
import { faqItems } from "@/components/sections/faq-data";
import { FAQSection } from "@/components/sections/faq";
import { Footer } from "@/components/sections/footer";
import { Header } from "@/components/sections/header";
import { Hero } from "@/components/sections/hero";
import { ReviewsSection } from "@/components/sections/reviews-section";
import { SavingsSection } from "@/components/sections/savings-section";
import { ServiceAreasSection } from "@/components/sections/service-areas-section";
import { WhyChooseUsSection } from "@/components/sections/why-choose-us";
import { SectionProgress } from "@/components/ui/section-progress";
import { serviceAreaPagesDirectory } from "@/content/service-areas";
import { businessSocialLinks } from "@/content/social-links";
import { getReviewSummary, type ReviewSummary } from "@/lib/review-summary";

const REVIEWS_SECTION_ENABLED = true;

export const metadata = {
  title: "DAPL Appliance Repair | Charlotte, Greensboro, Winston-Salem",
};

export const revalidate = 3600;

function getLocalBusinessSchema(reviewSummary: ReviewSummary) {
  return {
  "@context": "https://schema.org",
  "@type": "LocalBusiness",
  name: "DAPL Appliance Repair",
  description:
    "Expert appliance repair services in Charlotte, Greensboro, Winston-Salem, and nearby areas of North and South Carolina.",
  telephone: "+1-980-393-6588",
  email: "dapl.appliance.repair@gmail.com",
  address: {
    "@type": "PostalAddress",
    streetAddress: "9401 Peckham Rye Rd",
    addressLocality: "Mint Hill",
    addressRegion: "NC",
    postalCode: "28227",
    addressCountry: "US",
  },
  areaServed: serviceAreaPagesDirectory.map((area) => createCitySchema(area.city, area.state)),
  url: "https://www.daplappliance.com",
  sameAs: businessSocialLinks.map((socialLink) => socialLink.href),
  makesOffer: {
    "@type": "Offer",
    itemOffered: { "@type": "Service", serviceType: "Appliance Repair Service" },
  },
  aggregateRating: {
    "@type": "AggregateRating",
    ratingValue: reviewSummary.rating,
    reviewCount: String(reviewSummary.reviewCountValue),
  },
  openingHoursSpecification: [
    {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
        "Sunday",
      ],
      opens: "07:00",
      closes: "20:00",
    },
  ],
};
}

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqItems.map((item) => ({
    "@type": "Question",
    name: item.question,
    acceptedAnswer: {
      "@type": "Answer",
      text: item.answer,
    },
  })),
};

export default async function Home() {
  const reviewSummary = await getReviewSummary();
  const localBusinessSchema = getLocalBusinessSchema(reviewSummary);

  return (
    <div className="home-wide min-h-screen bg-background text-foreground">
      <Header home />
      <SectionProgress />
      <main>
        <HomeAreaProvider>
          <Hero rating={reviewSummary.rating} reviewCount={reviewSummary.reviewCount} />
          <SavingsSection />
          <AppliancesSection />
          <BrandsSection />
          <WhyChooseUsSection rating={reviewSummary.rating} reviews={reviewSummary.reviewCountValue} />
          <ServiceAreasSection />
        </HomeAreaProvider>
        {REVIEWS_SECTION_ENABLED ? (
          <ReviewsSection reviews={reviewSummary.reviews} summary={reviewSummary} />
        ) : null}
        <FAQSection />
        <ContactSection home title="Let’s get your appliance working again." description="Tell us what’s going on. We’ll confirm coverage and timing for your address." />
        <BottomCtaSection />
      </main>
      <Footer />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(localBusinessSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />
    </div>
  );
}
