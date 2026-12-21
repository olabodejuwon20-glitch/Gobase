import {
  Database,
  ClipboardList,
  Upload,
  Plug,
  LayoutGrid,
  ArrowRight,
  ChevronDown,
  ArrowUp,
  Check,
  Copy,
  Terminal,
  Mail,
  Link2,
  UserPlus,
  Code2,
  FilePenLine,
  Globe2,
  Store,
  Users,
} from "lucide-react";
import { modes } from "./roles";
import { BrandMark } from "./brand-mark";
import styles from "./landing.module.css";
import { useEffect, useState, useRef } from "react";

const guides: Record<string, string> = {
  "Business owner":
    "Register your website and invite the people who manage it.",
  Developer:
    "Connect an existing site with an API or a small code snippet, then hand over its dashboard.",
  Agency:
    "Organize client websites in separate workspaces and assign access by website.",
};
const paths = [
  {
    icon: Store,
    title: "Business owners",
    copy: "Update your website content, products and enquiries from a dashboard made for daily work.",
  },
  {
    icon: Code2,
    title: "Developers",
    copy: "Connect the frontend you already built. Give clients control without building another admin panel.",
  },
  {
    icon: Users,
    title: "Agencies",
    copy: "Keep each client's websites and team access organized as your work grows.",
  },
];
const examples = [
  {
    name: "Content",
    icon: FilePenLine,
    site: "Forma Studio",
    items: [
      ["Studio portfolio", "Published"],
      ["Our services", "Published"],
      ["Team profile", "Draft"],
    ],
  },
  {
    name: "Forms & enquiries",
    icon: Mail,
    site: "Fieldwork Gardens",
    items: [
      ["Garden consultation", "Today"],
      ["Courtyard redesign", "Yesterday"],
      ["Maintenance quote", "Monday"],
    ],
  },
  {
    name: "Products & stock",
    icon: Store,
    site: "Oak & Co",
    items: [
      ["Linen shirt", "12 in stock"],
      ["Canvas tote", "8 in stock"],
      ["Wool jacket", "Sold out"],
    ],
  },
  {
    name: "Orders",
    icon: ClipboardList,
    site: "Oak & Co",
    items: [
      ["Order #104", "Requested"],
      ["Order #103", "Confirmed"],
      ["Order #102", "Fulfilled"],
    ],
  },
  {
    name: "Collections",
    icon: Database,
    site: "North Studio",
    items: [
      ["Properties", "18 records"],
      ["Agents", "6 records"],
      ["Neighbourhoods", "9 records"],
    ],
  },
  {
    name: "Imports",
    icon: Upload,
    site: "Bloom Journal",
    items: [
      ["Blog posts", "CSV"],
      ["Page content", "JSON"],
      ["Existing slugs", "Skipped"],
    ],
  },
  {
    name: "Client access",
    icon: Users,
    site: "Forma Studio",
    items: [
      ["Maya", "Client admin"],
      ["Ada", "Content editor"],
      ["Leo", "Viewer"],
    ],
  },
  {
    name: "Websites",
    icon: LayoutGrid,
    site: "Studio workspace",
    items: [
      ["Forma Studio", "Portfolio"],
      ["Bloom Journal", "Blog"],
      ["Oak & Co", "Store"],
    ],
  },
  {
    name: "Integrations",
    icon: Plug,
    site: "Integration centre",
    items: [
      ["Browser SDK", "JavaScript"],
      ["Forms and orders", "Embeds"],
      ["Website builders", "AI prompt"],
    ],
  },
  {
    name: "Connector pilots",
    icon: Link2,
    site: "Connector pilots",
    items: [
      ["WordPress", "Posts and pages"],
      ["Shopify", "Products and stock"],
      ["Shopify orders", "Order notes"],
    ],
  },
];
const headline = "We handle the backend.";
function TypedHeadline() {
  const [count, setCount] = useState(headline.length);
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let timer: number;
    function restart() {
      clearTimeout(timer);
      if (motion.matches) {
        setCount(headline.length);
        return;
      }
      let n = 0;
      let step = 1;
      function tick() {
        setCount(n);
        if (n === headline.length) step = -1;
        if (n === 0) step = 1;
        const delay =
          n === headline.length ? 2400 : n === 0 ? 300 : step > 0 ? 75 : 38;
        n += step;
        timer = window.setTimeout(tick, delay);
      }
      tick();
    }
    restart();
    motion.addEventListener("change", restart);
    return () => {
      clearTimeout(timer);
      motion.removeEventListener("change", restart);
    };
  }, []);
  return (
    <span className={styles.typed}>
      <span className={styles.reader}>{headline}</span>
      <span aria-hidden="true">
        {headline.split("").map((letter, i) => (
          <span
            key={i}
            style={{ opacity: i < count ? 1 : 0 }}
            className={i === count - 1 ? styles.cursor : undefined}
          >
            {letter}
          </span>
        ))}
      </span>
    </span>
  );
}
const steps = [
  [
    Globe2,
    "Register your website",
    "Add your domain and choose what the team will manage, from blog posts to inventory.",
  ],
  [
    Link2,
    "Connect your frontend",
    "Use a snippet, the API or a guided prompt in your website builder. Test the connection before publishing.",
  ],
  [
    UserPlus,
    "Invite your client",
    "Choose a role and share the admin link. Each person gets access to the websites you select.",
  ],
] as const;

export function SetupGuide({ mode }: { mode: string }) {
  return <p aria-live="polite">{guides[mode]}</p>;
}

export function Landing({
  mode,
  choose,
  onCreate,
  children,
}: {
  mode: string;
  choose: (value: string) => void;
  onCreate: () => void;
  children: React.ReactNode;
}) {
  const page = useRef<HTMLDivElement>(null);
  const [demo, setDemo] = useState(0);
  const [catalog, setCatalog] = useState(false);
  const [copy, setCopy] = useState("Copy");
  const snippet = `import { createClient } from
  "https://gobase-silk.vercel.app/gobase.js";

const site = createClient("YOUR_PUBLIC_SITE_ID");
${catalog ? "const products = await site.products();" : "const entries = await site.content();"}`;
  useEffect(() => {
    if (!page.current || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add(styles.enter);
        observer.unobserve(entry.target);
      }
    });
    page.current
      .querySelectorAll("[data-reveal]")
      .forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);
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
  const productLinks = examples.map(({ name, icon: Icon }, i) => (
    <a key={name} href="#demo" onClick={() => setDemo(i)}>
      <Icon />
      {name}
    </a>
  ));
  const audienceLinks = paths.map(({ title, icon: Icon }, i) => (
    <a key={title} href="#who-its-for" onClick={() => choose(modes[i])}>
      <Icon />
      {title}
    </a>
  ));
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
          {["Product", "Solutions"].map((label, i) => (
            <details name="landing-menu" key={label}>
              <summary>
                {label}
                <ChevronDown />
              </summary>
              <div
                className={
                  i === 0
                    ? styles.dropdown + " " + styles.products
                    : styles.dropdown
                }
              >
                {i === 0 ? productLinks : audienceLinks}
              </div>
            </details>
          ))}
          <a href="#how-it-works">How it works</a>
          <a href="#developers">Developers</a>
          <a href="/roadmap">Roadmap</a>
          <a href="/support">Support</a>
          <a href="#sign-in" className={styles.signIn}>
            Sign in
          </a>
          <button
            type="button"
            onClick={() => {
              dismiss();
              onCreate();
            }}
          >
            Get started <ArrowRight aria-hidden="true" />
          </button>
        </nav>
      </header>
      <main inert={menuOpen}>
        <section className={styles.hero}>
          <div className={styles.heroCard}>
            <div className={styles.heroArc} aria-hidden="true" />
            <div className={styles.heroGrid} aria-hidden="true" />
            <p className={styles.heroEyebrow}>
              One workspace. All your websites.
            </p>
            <div className={styles.pipeline} aria-hidden="true">
              <div className={styles.pipelineNode}>
                <span>
                  <Globe2 />
                </span>
                <small>Website</small>
              </div>
              <div className={styles.pipelineBeam} />
              <div className={`${styles.pipelineNode} ${styles.pipelineHub}`}>
                <span>
                  <BrandMark />
                </span>
                <small>GoBase</small>
              </div>
              <div className={styles.pipelineBeam} />
              <div className={styles.pipelineNode}>
                <span>
                  <Users />
                </span>
                <small>Client</small>
              </div>
            </div>
            <div className={styles.heroContent}>
              <h1>
                Build the website.
                <br />
                <TypedHeadline />
              </h1>
              <p>
                Connect an existing website, manage its content and customer
                requests, then hand its owner a dashboard. Your frontend stays
                yours.
              </p>
              <div className={styles.heroActions}>
                <button type="button" onClick={onCreate}>
                  Create your workspace <ArrowRight aria-hidden="true" />
                </button>
                <a href="#how-it-works">See how it works</a>
              </div>
              <small className={styles.heroNote}>
                No source upload required · Built for client handoff
              </small>
            </div>
          </div>
        </section>
        <section id="demo" className={styles.preview}>
          <div data-reveal>
            <span className={styles.kicker}>Explore GoBase</span>
            <h2>One workspace for every site.</h2>
            <p>
              {
                [
                  "Publish pages and posts without editing your frontend. Keep unfinished changes in drafts.",
                  "Collect form submissions and review customer enquiries by website.",
                  "Manage product images, prices, variants and inventory from your store dashboard.",
                  "Review order requests, confirm stock and track fulfilment. Payments are collected separately.",
                  "Define fields for your own data and manage records from the dashboard or the collections REST API.",
                  "Preview existing content and product files before importing. Save entries as drafts and check for duplicates.",
                  "Give each client a dedicated admin link and choose what each person can manage on that site.",
                  "Organise client websites in one workspace. Switch between projects and review activity across sites.",
                  "Use JavaScript, embeds or a guided AI prompt to connect an existing frontend without sharing your repository.",
                  "Try WordPress post and page editing. The Shopify pilot has been tested with a simulated store.",
                ][demo]
              }
            </p>
            <label className={styles.picker}>
              Explore a feature
              <select
                value={demo}
                onChange={(e) => setDemo(Number(e.target.value))}
              >
                {examples.map(({ name }, i) => (
                  <option key={name} value={i}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className={styles.window} data-reveal>
            <div className={styles.bar}>
              <BrandMark /> {examples[demo].site}
              <small>Sample data</small>
            </div>
            <div aria-live="polite">
              <div className={styles.sheet} key={demo}>
                <h3>{examples[demo].name}</h3>
                {examples[demo].items.map(([name, status]) => (
                  <div key={name}>
                    <span>{name}</span>
                    <small>{status}</small>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
        <section className={styles.flow} id="how-it-works">
          <div data-reveal>
            <span className={styles.kicker}>How it works</span>
            <h2>From setup to handoff.</h2>
          </div>
          <ol>
            {steps.map(([Icon, title, body]) => (
              <li key={title} data-reveal>
                <div>
                  <Icon />
                </div>
                <h3>{title}</h3>
                <p>{body}</p>
              </li>
            ))}
          </ol>
        </section>
        <section className={styles.audience} id="who-its-for">
          <div data-reveal>
            <span className={styles.kicker}>Who it’s for</span>
            <h2>How do you manage websites?</h2>
          </div>
          <div className={styles.paths}>
            {paths.map(({ icon: Icon, title, copy }, i) => (
              <button
                type="button"
                data-reveal
                key={title}
                aria-pressed={mode === modes[i]}
                onClick={() => choose(modes[i])}
              >
                <Icon />
                <strong>{title}</strong>
                <span>{copy}</span>
                {mode === modes[i] && <Check />}
              </button>
            ))}
          </div>
          <div className={styles.choice}>
            <SetupGuide mode={mode} />
            <button type="button" onClick={onCreate}>
              Get started <ArrowRight />
            </button>
          </div>
        </section>
        <section className={styles.developer} id="developers">
          <div data-reveal>
            <span className={styles.kicker}>For developers</span>
            <h2>Keep your frontend.</h2>
            <p>
              Read published content with the browser SDK, embed a form or
              manage collection records through the REST API. Your source code
              stays with you.
            </p>
            <p>
              Replace the example ID with your public website ID. Keep private
              keys on your server.
            </p>
          </div>
          <div className={styles.codePanel} data-reveal>
            <div className={styles.bar}>
              <Terminal /> Browser SDK{" "}
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(snippet);
                    setCopy("Copied");
                  } catch {
                    setCopy("Select code manually");
                  }
                }}
              >
                <Copy />
                {copy}
              </button>
            </div>
            <div className={styles.tabs}>
              {["Content", "Products"].map((label, i) => (
                <button
                  key={label}
                  type="button"
                  aria-pressed={catalog === !!i}
                  onClick={() => {
                    setCatalog(!!i);
                    setCopy("Copy");
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            <pre>
              <code>{snippet}</code>
            </pre>
          </div>
        </section>
        <section className={styles.roadmapTeaser}>
          <div data-reveal>
            <span className={styles.kicker}>On the roadmap</span>
            <h2>What’s next for GoBase?</h2>
            <p>Explore plans for payments, visual editing and GoBase AI.</p>
            <a href="/roadmap">
              View the roadmap <ArrowRight />
            </a>
          </div>
        </section>
        <section className={styles.entry} id="sign-in">
          <div data-reveal>
            <span className={styles.kicker}>START WITH YOUR WEBSITE</span>
            <h2>Start with one website.</h2>
            <p>
              Create a workspace for your site, or sign in to continue where you
              left off.
            </p>
            <button type="button" onClick={onCreate}>
              Create your workspace <ArrowRight aria-hidden="true" />
            </button>
          </div>
          {children}
        </section>
      </main>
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
            {productLinks.slice(0, 3)}
            <a href="#demo">Explore all features</a>
            <a href="#how-it-works">How it works</a>
          </nav>
          <nav aria-label="Solutions">
            <strong>Solutions</strong>
            {audienceLinks}
          </nav>
          <nav aria-label="Resources">
            <strong>Resources</strong>
            <a href="#developers">Browser SDK</a>
            <a href="/roadmap">Roadmap</a>
            <a href="/support">Help centre</a>
            <a href="/support#contact">Contact support</a>
          </nav>
          <nav aria-label="Account">
            <strong>Account</strong>
            <a href="#sign-in">Sign in</a>
            <button type="button" onClick={onCreate}>
              Create account
            </button>
            <a href="/support#invitations">Invitation help</a>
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
