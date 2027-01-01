"use client";

import { ServiceMenu, type MenuType } from "./service-menu";
import styles from "./service-menu.module.css";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { ChevronDown, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { BookOnlineButton } from "@/components/ui/book-online-button";


const navItems: { href: string; label: string; dropdown?: MenuType }[] = [
  { href: "/#offer", label: "Offer" },
  { href: "/#appliances", label: "Appliances", dropdown: "appliances" },
  { href: "/#brands", label: "Brands", dropdown: "brands" },
  { href: "/blog", label: "Blog" },
  { href: "/#why-us", label: "Why Choose Us" },
  { href: "/#faq", label: "FAQ" },
  { href: "/booking", label: "Booking" },
];

type HeaderProps = {
  home?: boolean;
  logoHref?: string;
};

export function Header({ home, logoHref }: HeaderProps = {}) {
  const items = home ? navItems.map(item=>item.label==="Booking"?{...item,href:"/#service-areas",label:"Service Areas"}:item) : navItems;

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [menu, setMenu] = useState<MenuType>();
  const reduced = useReducedMotion();
  const drawer = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const pinned = useRef(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const headerRef = useRef<HTMLElement | null>(null);

  const closeMenu = () => {
    setIsMenuOpen(false);
    setMenu(undefined);
    pinned.current = false;
  };

  useEffect(() => {
    if (!isMenuOpen || !drawer.current) return;
    drawer.current.scrollTop = 0;
    drawer.current.querySelector<HTMLButtonElement>('button[aria-pressed="true"], button')?.focus({ preventScroll: true });
  }, [menu, isMenuOpen]);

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

    const onEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !headerRef.current?.contains(event.target as Node)) closeMenu();
    };
    document.addEventListener("keydown", onEscape);
    const breakpoint = window.matchMedia("(min-width: 80rem)");
    breakpoint.addEventListener("change", closeMenu);
    document.addEventListener("pointerdown", handlePointerDown);

    return () => {
      document.removeEventListener("keydown", onEscape);
      breakpoint.removeEventListener("change", closeMenu);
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
      onKeyDown={event => {
        if (event.key !== "Escape" || (!isMenuOpen && !menu)) return;
        const trigger = isMenuOpen ? toggle.current : headerRef.current?.querySelector<HTMLButtonElement>('[aria-expanded="true"]');
        closeMenu();
        trigger?.focus();
      }}
      className={`sticky top-0 ${isMenuOpen ? "z-[1440]" : "z-[70]"} border-b transition-colors duration-300 ${
        isScrolled
          ? "border-border/90 bg-surface/95 shadow-sm backdrop-blur"
          : "border-transparent bg-surface/85"
      }`}
    >
      {menu && !isMenuOpen && <div aria-hidden className={styles.shade} onClick={closeMenu} />}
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
                <div key={item.href} className={styles.dropdown}
                  onPointerEnter={e => {
                    if (e.pointerType === "mouse" && menu !== item.dropdown) {
                      pinned.current = false;
                      setMenu(item.dropdown);
                    }
                  }}
                  onPointerLeave={e => {
                    if (e.pointerType === "mouse" && !pinned.current && !e.currentTarget.contains(document.activeElement)) closeMenu();
                  }}
                  onBlur={e => {
                    if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget) && menu === item.dropdown) closeMenu();
                  }}>
                  <button type="button" className={styles.trigger}
                    aria-controls={item.dropdown + "-dropdown"} aria-expanded={menu === item.dropdown}
                    onClick={() => {
                      if (menu === item.dropdown && pinned.current) return closeMenu();
                      pinned.current = true;
                      setMenu(item.dropdown);
                    }}>
                    {item.label} <ChevronDown size={15} aria-hidden />
                  </button>
                  <div className={styles.panel} hidden={menu !== item.dropdown}
                    id={item.dropdown + "-dropdown"} data-kind={item.dropdown}>
                    <ServiceMenu key={String(menu === item.dropdown)} kind={item.dropdown} close={closeMenu} />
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

          <button
            type="button"
            ref={toggle}
            aria-label="Toggle menu"
            aria-expanded={isMenuOpen}
            onClick={() => {
              setIsMenuOpen((open) => !open);
              setMenu(undefined);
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
            ref={drawer}
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: reduced ? 0 : 0.2 }}
            className="absolute left-0 right-0 top-full z-[60] h-[calc(100dvh-100%)] overflow-y-auto overscroll-contain border-t border-border bg-surface shadow-[0_24px_60px_rgba(15,42,86,0.12)] xl:hidden"
          >
            {menu ? (
              <nav key={menu} className={styles.drawer} aria-label="Service menu">
                <div className={styles.switcher}>
                  <button type="button" aria-label="Back to menu" onClick={() => setMenu(undefined)}>
                    <ChevronLeft size={18} />
                  </button>
                  <button type="button" aria-pressed={menu === "appliances"} onClick={() => setMenu("appliances")}>Appliances</button>
                  <button type="button" aria-pressed={menu === "brands"} onClick={() => setMenu("brands")}>Brands</button>
                </div>
                <ServiceMenu kind={menu} mobile close={closeMenu} />
              </nav>
            ) : (
              <nav className="container-shell flex min-h-full flex-col gap-1 py-5">
                {items.map(item => item.dropdown ? (
                  <button key={item.href} type="button" onClick={() => setMenu(item.dropdown)}
                    className="flex w-full items-center justify-between px-1 py-3 text-lg font-bold text-foreground">
                    {item.label}<ChevronRight size={18} />
                  </button>
                ) : (
                  <a key={item.href} href={item.href} onClick={closeMenu}
                    className="rounded-2xl px-1 py-3 text-lg font-bold text-foreground transition hover:text-primary">
                    {item.label}
                  </a>
                ))}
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
            )}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </header>
  );
}
