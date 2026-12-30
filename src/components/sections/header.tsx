"use client";

import { useBrandHref } from "./local-navigation";

import { AnimatePresence, motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { BookOnlineButton } from "@/components/ui/book-online-button";
import { brandPagesDirectory } from "@/content/brand-directory";

const navItems = [
  { href: "/#offer", label: "Offer" },
  { href: "/#appliances", label: "Appliances", dropdown: "appliances" },
  { href: "/#brands", label: "Brands", dropdown: "brands" },
  { href: "/blog", label: "Blog" },
  { href: "/#why-us", label: "Why Choose Us" },
  { href: "/#faq", label: "FAQ" },
  { href: "/booking", label: "Booking" },
];

const applianceLinks = [
  { href: "/refrigerator-repair-charlotte-nc", label: "Refrigerator Repair" },
  { href: "/washer-repair-charlotte-nc", label: "Washer Repair" },
  { href: "/dryer-repair-charlotte-nc", label: "Dryer Repair" },
  { href: "/dishwasher-repair-charlotte-nc", label: "Dishwasher Repair" },
  { href: "/oven-repair-charlotte-nc", label: "Oven Repair" },
  { href: "/cooktop-repair-charlotte-nc", label: "Cooktop Repair" },
  { href: "/freezer-repair-charlotte-nc", label: "Freezer Repair" },
  { href: "/ice-machine-repair-charlotte-nc", label: "Ice Machine Repair" },
  { href: "/wine-cooler-repair-charlotte-nc", label: "Wine Cooler Repair" },
  { href: "/commercial-refrigerator-repair-charlotte-nc", label: "Commercial Refrigerator Repair" },
];

const brandLinks = brandPagesDirectory.map((brand) => ({
  href: `/brands/${brand.slug}`,
  label: `${brand.name} Appliance Repair`,
}));

type HeaderProps = {
  home?: boolean;
  logoHref?: string;
};

export function Header({ home, logoHref }: HeaderProps = {}) {
  const items = home ? navItems.map(item=>item.label==="Booking"?{...item,href:"/#service-areas",label:"Service Areas"}:item) : navItems;
  const brandHref = useBrandHref();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isAppliancesOpen, setIsAppliancesOpen] = useState(false);
  const [isBrandsOpen, setIsBrandsOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const headerRef = useRef<HTMLElement | null>(null);

  const closeMenu = () => {
    setIsMenuOpen(false);
    setIsAppliancesOpen(false);
    setIsBrandsOpen(false);
  };

  const scrollToTop = () => {
    closeMenu();
    if (logoHref) {
      return;
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      if (!headerRef.current?.contains(event.target as Node)) {
        closeMenu();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, []);

  useEffect(() => {
    if (!isMenuOpen) {
      return;
    }

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [isMenuOpen]);

  return (
    <header
      ref={headerRef}
      className={`sticky top-0 z-[70] border-b transition-all duration-300 ${
        isScrolled
          ? "border-border/90 bg-surface/95 shadow-sm backdrop-blur"
          : "border-transparent bg-surface/85"
      }`}
    >
      <div className="container-shell max-w-[1440px]">
        <div className="flex h-20 items-center justify-between gap-6">
          {logoHref ? (
            <Link href={logoHref} onClick={closeMenu} className="flex items-center gap-3 text-left" aria-label="Go to homepage">
              <Image
                src="/logo.jpg"
                alt="DAPL Appliance Repair logo"
                width={80}
                height={80}
                sizes="80px"
                loading="eager"
                fetchPriority="high"
              />
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">
                  DAPL
                </p>
                <p className="text-base font-bold text-primary">Appliance Repair</p>
              </div>
            </Link>
          ) : (
            <button
              type="button"
              onClick={scrollToTop}
              className="flex items-center gap-3 text-left"
              aria-label="Scroll to top"
            >
              <Image
                src="/logo.jpg"
                alt="DAPL Appliance Repair logo"
                width={80}
                height={80}
                sizes="80px"
                loading="eager"
                fetchPriority="high"
              />
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">
                  DAPL
                </p>
                <p className="text-base font-bold text-primary">Appliance Repair</p>
              </div>
            </button>
          )}

          <nav className="hidden items-center gap-4 xl:flex 2xl:gap-6">
            {items.map((item) =>
              item.dropdown ? (
                <div key={item.href} className="group relative">
                  <a
                    href={item.href}
                    className="inline-flex items-center gap-1.5 py-7 text-sm font-medium text-foreground/90 transition hover:text-primary"
                  >
                    {item.label}
                    <svg className="h-4 w-4 transition group-hover:rotate-180" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                      <path d="m5.5 7.5 4.5 4.5 4.5-4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </a>
                  <div
                    className={`invisible absolute top-full max-h-[min(70vh,640px)] translate-y-2 overflow-y-auto rounded-2xl border border-border bg-white p-3 opacity-0 shadow-xl shadow-primary/10 transition duration-150 group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100 ${
                      item.dropdown === "brands" ? "left-1/2 w-[760px] -translate-x-1/2" : "left-0 w-[520px]"
                    }`}
                  >
                    <div className={`grid gap-1 ${item.dropdown === "brands" ? "grid-cols-3" : "grid-cols-2"}`}>
                      {(item.dropdown === "appliances" ? applianceLinks : brandLinks).map((link) => (
                        <Link
                          key={link.href}
                          href={brandHref(link.href)}
                          className="rounded-xl px-4 py-3 text-sm font-semibold text-foreground/85 transition hover:bg-primary/5 hover:text-primary"
                        >
                          {link.label}
                        </Link>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <a
                  key={item.href}
                  href={item.href}
                  className="text-sm font-medium text-foreground/90 transition hover:text-primary"
                >
                  {item.label}
                </a>
              ),
            )}
            <a
              href={home ? "#contact" : "tel:+19803936588"}
              className="depth-btn depth-schedule depth-header"
            >
              {home ? "Request a Call" : "Schedule Your Repair"}
            </a>
            <BookOnlineButton
              location="site_header"
              className="depth-btn depth-book depth-header"
            />
          </nav>

          {home && <a href="#contact" className="depth-btn depth-schedule depth-header ml-auto xl:hidden" style={{fontSize:11,paddingInline:10}}>Request a Call</a>}
          <button
            type="button"
            aria-label="Toggle menu"
            aria-expanded={isMenuOpen}
            onClick={() => {
              setIsMenuOpen((open) => !open);
              setIsAppliancesOpen(false);
              setIsBrandsOpen(false);
            }}
            className="grid h-10 w-10 place-items-center rounded-lg border border-border text-foreground xl:hidden"
          >
            {isMenuOpen ? (
              <X className="h-5 w-5" aria-hidden />
            ) : (
              <span aria-hidden>
                <span className="block h-0.5 w-5 bg-foreground" />
                <span className="mt-1.5 block h-0.5 w-5 bg-foreground" />
                <span className="mt-1.5 block h-0.5 w-5 bg-foreground" />
              </span>
            )}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {isMenuOpen ? (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="absolute left-0 right-0 top-full z-[60] h-[calc(100dvh-5rem)] overflow-y-auto overscroll-contain border-t border-border bg-surface shadow-[0_24px_60px_rgba(15,42,86,0.12)] xl:hidden"
          >
            <nav className="container-shell flex min-h-full flex-col gap-1 py-5">
              {items.map((item) =>
                item.dropdown ? (
                  <div key={item.href}>
                    <button
                      type="button"
                      aria-expanded={item.dropdown === "appliances" ? isAppliancesOpen : isBrandsOpen}
                      onClick={() => {
                        if (item.dropdown === "appliances") {
                          setIsAppliancesOpen((open) => !open);
                          setIsBrandsOpen(false);
                          return;
                        }

                        setIsBrandsOpen((open) => !open);
                        setIsAppliancesOpen(false);
                      }}
                      className="flex w-full items-center justify-between rounded-2xl px-1 py-3 text-left text-lg font-bold text-foreground transition hover:text-primary"
                    >
                      {item.label}
                      <span className="relative h-5 w-5 text-primary" aria-hidden="true">
                        <span className="absolute left-1/2 top-1/2 h-0.5 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-current" />
                        <span
                          className={`absolute left-1/2 top-1/2 h-4 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-current transition ${
                            (item.dropdown === "appliances" ? isAppliancesOpen : isBrandsOpen)
                              ? "rotate-90 opacity-0"
                              : "rotate-0 opacity-100"
                          }`}
                        />
                      </span>
                    </button>
                    <AnimatePresence initial={false}>
                      {(item.dropdown === "appliances" ? isAppliancesOpen : isBrandsOpen) ? (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.18 }}
                          className="overflow-hidden"
                        >
                          <div className="mb-2 mt-1 grid gap-1 border-l border-border pl-4">
                            {(item.dropdown === "appliances" ? applianceLinks : brandLinks).map((link) => (
                              <Link
                                key={link.href}
                                href={brandHref(link.href)}
                                onClick={closeMenu}
                                className="py-2 text-sm font-semibold text-foreground/75 transition hover:text-primary"
                              >
                                {link.label}
                              </Link>
                            ))}
                          </div>
                        </motion.div>
                      ) : null}
                    </AnimatePresence>
                  </div>
                ) : (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={closeMenu}
                    className="rounded-2xl px-1 py-3 text-lg font-bold text-foreground transition hover:text-primary"
                  >
                    {item.label}
                  </a>
                ),
              )}
              <div className="mt-auto grid gap-2 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-6">
                <a
                  href={home ? "#contact" : "tel:+19803936588"}
                  onClick={closeMenu}
                  className="depth-btn depth-schedule"
                >
                  {home ? "Request a Call" : "Schedule Your Repair"}
                </a>
                <BookOnlineButton
                  location="mobile_header"
                  onClick={closeMenu}
                  className="depth-btn depth-book"
                />
              </div>
            </nav>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </header>
  );
}
