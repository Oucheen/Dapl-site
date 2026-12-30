import { MapPin, ReceiptText, ShieldCheck, Clock3 } from "lucide-react";
import { HomeStats } from "./home-controls";
import { serviceAreaPagesDirectory } from "@/content/service-areas";
import { brandPagesDirectory } from "@/content/brand-directory";
import { FadeUp } from "@/components/ui/fade-up";
import { SectionHeading } from "@/components/ui/section-heading";

const features = [
  {
    title: "Local Service Team",
    text: "We know the area, arrive on time, and provide friendly neighborhood service.",
  },
  {
    title: "Transparent Pricing",
    text: "No surprise charges. You get clear quotes and affordable repair options.",
  },
  {
    title: "Certified Technicians",
    text: "Skilled professionals with practical experience across major appliance types.",
  },
  {
    title: "Fast Turnaround",
    text: "Same-day and priority scheduling options whenever availability allows.",
  },
];

export function WhyChooseUsSection({
  rating,
  reviews,
}: {
  rating: string;
  reviews: number;
}) {
  return (
    <section id="why-us" className="bg-[#f2f5f9] py-20">
      <div className="container-shell">
        <FadeUp>
          <SectionHeading
            eyebrow="Why Choose Us"
            title="Local service across the Carolinas"
          />
        </FadeUp>
        <HomeStats
          values={[
            rating,
            String(reviews),
            String(serviceAreaPagesDirectory.length),
            String(brandPagesDirectory.length),
          ]}
        />
        <div className="mt-10 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
          {features.map((feature, index) => {
            const Icon = [MapPin, ReceiptText, ShieldCheck, Clock3][index];
            return (
              <FadeUp key={feature.title} delay={index * 0.08}>
                <article className="rounded-2xl border border-border bg-surface h-full p-4 sm:p-6 shadow-sm">
                  <Icon
                    className="mb-3 rounded-xl bg-blue-50 p-2 text-blue-700"
                    size={42}
                  />
                  <h3 className="text-lg font-bold text-primary">
                    {feature.title}
                  </h3>
                  <p className="mt-3 text-sm leading-7 text-muted">
                    {feature.text}
                  </p>
                </article>
              </FadeUp>
            );
          })}
        </div>
      </div>
    </section>
  );
}
