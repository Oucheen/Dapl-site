import { OfferControls } from "./home-controls";
import Link from "next/link";
const savings = [
  {
    title: "Veterans and military",
    text: "For veterans and active-duty military when eligible repair work is approved.",
  },
  {
    title: "Senior customers",
    text: "Save on an eligible completed residential repair. Ask about eligibility when scheduling.",
  },
  {
    title: "Returning customers",
    text: "A loyalty discount for repeat customers on eligible approved repairs.",
  },
];

export function SavingsSection() {
  return (
    <section id="offer" className="container-shell py-9 lg:py-12">
      <div className="home-coupon">
        <div>
          <p className="home-kicker">Service savings</p>
          <h2>
            <span className="text-accent">$15 off</span> your first repair
          </h2>
          <p>
            New residential customers save $15 on their first completed repair.
            One offer per household.{" "}
            <Link
              className="font-semibold underline"
              href="/new-customer-offer"
            >
              See offer details
            </Link>
          </p>
        </div>
        <OfferControls />
      </div>
      <details className="mt-4 text-center text-sm text-muted">
        <summary className="cursor-pointer font-semibold text-primary">
          More $15 savings for military, seniors and returning customers
        </summary>
        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          {savings.map((s) => (
            <article key={s.title}>
              <h3 className="font-bold">{s.title}</h3>
              {s.text}
            </article>
          ))}
        </div>
        <p className="mx-auto mt-4 max-w-3xl">
          One offer per completed residential repair. Discounts cannot be
          combined. Diagnostic-only and service-call-only visits are excluded.
          Mention your offer when scheduling. Eligibility and appointment
          availability are confirmed by service address.
        </p>
      </details>
    </section>
  );
}
