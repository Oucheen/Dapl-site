import type { ReactNode } from "react";
import { Footer } from "@/components/sections/footer";
import { Header } from "@/components/sections/header";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";

type InformationPageProps = {
  label: string;
  path: string;
  eyebrow: string;
  heading: string;
  introduction: string;
  children: ReactNode;
};

export function InformationPage({
  label,
  path,
  eyebrow,
  heading,
  introduction,
  children,
}: InformationPageProps) {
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
        name: label,
        item: `https://www.daplappliance.com${path}`,
      },
    ],
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Header logoHref="/" />
      <main>
        <Breadcrumbs items={[{ label: "Home", href: "/" }, { label }]} />

        <section className="relative overflow-hidden bg-surface pb-16 pt-16 sm:pb-20 sm:pt-20">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,_rgba(15,42,86,0.11),_transparent_35%),radial-gradient(circle_at_bottom_left,_rgba(207,36,49,0.08),_transparent_30%)]" />
          <div className="container-shell relative">
            <div className="mx-auto max-w-4xl [overflow-wrap:anywhere] rounded-[28px] border border-border bg-white/95 p-6 shadow-lg shadow-primary/5 sm:p-8 lg:p-10">
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary/80">
                {eyebrow}
              </p>
              <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl">
                {heading}
              </h1>
              <p className="mt-5 max-w-3xl text-base leading-8 text-muted sm:text-lg">
                {introduction}
              </p>
              <div className="mt-10 space-y-8">{children}</div>
            </div>
          </div>
        </section>
      </main>
      <Footer />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
    </div>
  );
}

export function InformationSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-2xl font-bold tracking-tight text-primary">{title}</h2>
      <div className="mt-3 space-y-4 text-sm leading-7 text-muted sm:text-base [&_a]:font-semibold [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4 [&_h3]:pt-2 [&_h3]:text-lg [&_h3]:font-bold [&_h3]:text-primary">
        {children}
      </div>
    </section>
  );
}
