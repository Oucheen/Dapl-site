import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Phone } from "lucide-react";
import { ContactSection } from "@/components/sections/contact-section";
import { Footer } from "@/components/sections/footer";
import { Header } from "@/components/sections/header";
import { TrackedAnchor } from "@/components/ui/tracked-anchor";

export const metadata: Metadata = {
  title: "New Customer Offer: $15 Off | DAPL Appliance Repair",
  description:
    "First-time residential customers save $15 on a completed appliance repair with code NEW15. Request service from DAPL Appliance Repair online.",
  alternates: { canonical: "/new-customer-offer" },
  openGraph: {
    title: "$15 Off Your First Repair | DAPL Appliance Repair",
    description:
      "New residential customers: use NEW15 for $15 off your first completed repair. See offer terms and request an appointment.",
    url: "/new-customer-offer",
    type: "website",
    locale: "en_US",
    images: [{ url: "/logo.jpg", alt: "DAPL Appliance Repair logo" }],
  },
};

export default function NewCustomerOfferPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Header logoHref="/" />
      <main>
        <section aria-labelledby="new-customer-title" className="bg-surface py-12 sm:py-16">
          <div className="container-shell grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr]">
            <div>
              <p className="text-sm font-semibold text-primary/80">New Customer Offer</p>
              <h1 id="new-customer-title" className="mt-4 max-w-2xl text-4xl font-extrabold leading-tight text-foreground sm:text-5xl">
                Save $15 on your first repair
              </h1>
              <p className="mt-5 max-w-2xl text-lg leading-8 text-muted">
                Welcome to DAPL Appliance Repair. First-time residential customers
                receive $15 off their first completed appliance repair.
              </p>
              <p className="mt-4 max-w-xl text-sm leading-7 text-muted">
                Refrigerator, washer, dryer, dishwasher, oven, or cooktop trouble?
                Request service with DAPL Appliance Repair and include NEW15.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <TrackedAnchor
                href="#contact"
                gtmEvent={{ event: "offer_claim_click", location: "new_customer_offer", promo_code: "NEW15" }}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-semibold text-white transition hover:brightness-110"
              >
                Request Service with NEW15 <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </TrackedAnchor>
              <TrackedAnchor
                href="tel:+19803936588"
                gtmEvent={{ event: "call_click", location: "new_customer_offer", promo_code: "NEW15" }}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-primary/20 bg-white px-5 py-3 text-sm font-semibold text-primary transition hover:bg-primary/5"
              >
                <Phone className="h-4 w-4 shrink-0" aria-hidden="true" /> Call (980) 393-6588
              </TrackedAnchor>
              </div>
              <p className="mt-4 max-w-xl text-sm leading-6 text-muted">
                NEW15 is included with your request below. Mention the code if you call.
              </p>
            </div>

            <aside aria-label="New customer savings" className="rounded-3xl border border-border bg-white p-6 shadow-lg shadow-primary/10 sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-5">
                <div>
                  <p className="text-sm font-semibold text-accent">New Customer Savings</p>
                  <p className="mt-3 text-4xl font-black text-primary">$15 OFF</p>
                  <p className="mt-2 text-sm text-muted">Your first completed residential repair</p>
                </div>
                <Image
                  src="/logo.jpg"
                  alt="DAPL Appliance Repair company logo"
                  width={120}
                  height={80}
                  sizes="120px"
                  className="h-20 w-[120px] object-contain"
                />
              </div>
              <div className="mt-7 border-y border-border py-5">
                <p className="text-sm font-semibold text-muted">Promo code</p>
                <code className="mt-2 block font-mono text-3xl font-black text-primary">NEW15</code>
                <p className="mt-3 text-sm leading-6 text-muted">
                  Use this offer on your first eligible appliance repair with DAPL Appliance Repair.
                </p>
              </div>
              <ul className="mt-5 space-y-3 text-sm leading-6 text-foreground/85">
                <li>For first-time residential customers</li>
                <li>One discount per household</li>
                <li>Diagnostic-only visits excluded</li>
              </ul>
            </aside>
          </div>
        </section>

        <section aria-labelledby="offer-terms-title" className="border-b border-border bg-white py-8">
          <div className="container-shell grid gap-6 lg:grid-cols-[1fr_2fr]">
            <div>
              <h2 id="offer-terms-title" className="text-xl font-bold text-primary">Offer terms</h2>
              <p className="mt-3 text-sm leading-6 text-muted">
                Serving Charlotte, Greensboro, Winston-Salem, and nearby service areas.
                Coverage depends on your address and available routes.
              </p>
            </div>
            <div>
              <ul className="list-disc space-y-2 pl-5 text-sm leading-6 text-foreground/85">
                <li>For first-time residential customers only.</li>
                <li>$15 off one completed appliance repair. Diagnostic-only visits are excluded.</li>
                <li>One discount per household. Cannot be combined with other offers.</li>
                <li>Request NEW15 when scheduling. Eligibility is confirmed before the discount is applied to the repair invoice.</li>
              </ul>
              <p className="mt-4 text-sm text-muted">
                Already a DAPL Appliance Repair customer? See our{" "}
                <Link href="/returning-customer-offer" className="font-semibold text-primary underline underline-offset-4">
                  returning customer offer
                </Link>.
              </p>
            </div>
          </div>
        </section>

        <ContactSection
          eyebrow="New Customer Offer"
          title="Request your first repair"
          description="Tell us about your appliance. Your request includes NEW15; we will confirm offer eligibility, address coverage, and appointment availability."
          source="new-customer-offer"
          defaultPromoCode="NEW15"
          successMessage="Thank you! Your service request with code NEW15 was sent. We will contact you to confirm eligibility and appointment availability."
        />
      </main>
      <Footer />
    </div>
  );
}
