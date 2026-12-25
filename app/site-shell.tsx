"use client";
import { useEffect, useState, useRef, type ReactNode } from "react";
import {
  ArrowRight,
  ArrowUp,
  ChevronDown,
  BookOpen,
  Blocks,
  CircleHelp,
  History,
  LifeBuoy,
  Mail,
  Map,
  Plug,
  ShieldCheck,
  Users,
  Store,
  Code2,
  Layers,
  Info,
} from "lucide-react";
import { BrandMark } from "./brand-mark";
import styles from "./landing.module.css";

const resources = [
  [BookOpen, "Documentation", "/docs"],
  [CircleHelp, "FAQs", "/faq"],
  [LifeBuoy, "Help centre", "/support"],
  [Mail, "Contact", "/contact"],
  [History, "Changelog", "/changelog"],
  [Map, "Roadmap", "/roadmap"],
  [Info, "About GoBase", "/about"],
] as const;
const solutions = [
  [Store, "Business owners", "/solutions#business"],
  [Code2, "Developers", "/solutions#developers"],
  [Users, "Agencies", "/solutions#agencies"],
] as const;
function links(items: readonly (readonly [typeof Store, string, string])[]) {
  return items.map(([Icon, label, href]) => (
    <a key={href} href={href}>
      <Icon aria-hidden="true" />
      {label}
    </a>
  ));
}

export function SiteShell({
  children,
  onCreate,
  productLinks,
  audienceLinks,
  page,
}: {
  children: ReactNode;
  onCreate?: () => void;
  productLinks?: ReactNode;
  audienceLinks?: ReactNode;
  page?: React.Ref<HTMLDivElement>;
}) {
  const home = onCreate ? "" : "/";
  const [menuOpen, setMenuOpen] = useState(false);
  const header = useRef<HTMLElement>(null);
  function closeGroups() {
    header.current
      ?.querySelectorAll("details")
      .forEach((item) => (item.open = false));
  }
  function dismiss() {
    closeGroups();
    setMenuOpen(false);
  }
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 1051px)");
    const outside = (e: Event) => {
      if (!header.current?.contains(e.target as Node)) closeGroups();
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const group = header.current?.querySelector("details[open]");
      if (group) {
        group.querySelector("summary")?.focus();
        closeGroups();
      } else if (!wide.matches) {
        header.current
          ?.querySelector<HTMLButtonElement>("button[aria-expanded=true]")
          ?.focus();
        setMenuOpen(false);
      }
    };
    wide.addEventListener("change", dismiss);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      wide.removeEventListener("change", dismiss);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  useEffect(() => {
    if (!menuOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [menuOpen]);
  return (
    <div ref={page} className={styles.page}>
      <header id="top" ref={header} className={styles.header}>
        <a className={styles.brand} href="/" aria-label="GoBase home">
          <BrandMark /> gobase<span className={styles.dot}>.</span>
        </a>
        <button
          type="button"
          className={`${styles.menuToggle} ${menuOpen ? styles.menuActive : ""}`}
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          aria-controls="landing-navigation"
          onClick={() => (menuOpen ? dismiss() : setMenuOpen(true))}
        >
          <span />
          <span />
        </button>
        <nav
          id="landing-navigation"
          onClick={(event) => {
            if ((event.target as Element).closest("a")) dismiss();
          }}
          aria-label="Main navigation"
          className={menuOpen ? styles.mobileOpen : ""}
        >
          <details name="landing-menu">
            <summary>
              Product <ChevronDown />
            </summary>
            <div
              className={
                productLinks
                  ? styles.dropdown + " " + styles.products
                  : styles.dropdown
              }
            >
              <a href="/features">
                <Blocks />
                All features
              </a>
              <a href="/integrations">
                <Plug />
                Integrations
              </a>
              <a href={home + "#how-it-works"}>
                <Layers />
                How it works
              </a>
              <a href="/security">
                <ShieldCheck />
                Security
              </a>
              {productLinks}
            </div>
          </details>
          <details name="landing-menu">
            <summary>
              Solutions <ChevronDown />
            </summary>
            <div className={styles.dropdown}>
              <a href="/solutions">
                <Layers />
                All solutions
              </a>
              {audienceLinks ?? links(solutions)}
            </div>
          </details>
          <a href="/pricing">Pricing</a>
          <a href="/docs">Developers</a>
          <details name="landing-menu">
            <summary>
              Resources <ChevronDown />
            </summary>
            <div className={styles.dropdown}>{links(resources)}</div>
          </details>
          <a href={home + "#sign-in"} className={styles.signIn}>
            Sign in
          </a>
          {onCreate ? (
            <button
              type="button"
              onClick={() => {
                dismiss();
                onCreate();
              }}
            >
              Get started <ArrowRight aria-hidden="true" />
            </button>
          ) : (
            <a className={styles.startLink} href="/#get-started">
              Get started <ArrowRight aria-hidden="true" />
            </a>
          )}
        </nav>
      </header>
      <main inert={menuOpen}>{children}</main>
      <footer inert={menuOpen} className={styles.footer}>
        <div className={styles.directory}>
          <div className={styles.identity}>
            <a className={styles.brand} href="#top" aria-label="GoBase home">
              <BrandMark /> gobase<span className={styles.dot}>.</span>
            </a>
            <p>
              One workspace.
              <br />
              All your websites.
            </p>
          </div>

          <nav aria-label="Product">
            <strong>Product</strong>
            <a href="/features">Features</a>
            <a href={home + "#how-it-works"}>How it works</a>
            <a href="/integrations">Integrations</a>
            <a href="/pricing">Pricing</a>
            <a href="/security">Security</a>
          </nav>
          <nav aria-label="Solutions">
            <strong>Solutions</strong>
            {links(solutions)}
            <a href={home + "#demo"}>Product tour</a>
            <a href={home + "#fieldwork"}>Fieldwork demo</a>
          </nav>
          <nav aria-label="Resources">
            <strong>Resources</strong>
            <a href="/docs">Documentation</a>
            <a href="/docs#api">REST API</a>
            <a href="/faq">FAQs</a>
            <a href="/support">Help centre</a>
            <a href="/support#invitations">Invitation help</a>
          </nav>
          <nav aria-label="Company">
            <strong>Company</strong>
            <a href="/about">About GoBase</a>
            <a href="/contact">Contact</a>
            <a href="/changelog">Changelog</a>
            <a href="/roadmap">Roadmap</a>
            <a href={home + "#sign-in"}>Sign in</a>
          </nav>
        </div>
        <div className={styles.legal}>
          <span>© {new Date().getFullYear()} GoBase by Nexolab Studio</span>
          <nav aria-label="Legal">
            <a href="/privacy">Privacy</a>
            <a href="/terms">Terms</a>
            <a href="/cookies">Cookies</a>
          </nav>
          <a href="#top">
            Back to top <ArrowUp />
          </a>
        </div>
      </footer>
    </div>
  );
}
