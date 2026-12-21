import {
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
    name: "Enquiries",
    icon: Mail,
    site: "Fieldwork Gardens",
    items: [
      ["Garden consultation", "Today"],
      ["Courtyard redesign", "Yesterday"],
      ["Maintenance quote", "Monday"],
    ],
  },
  {
    name: "Products",
    icon: Store,
    site: "Oak & Co",
    items: [
      ["Linen shirt", "12 in stock"],
      ["Canvas tote", "8 in stock"],
      ["Wool jacket", "Sold out"],
    ],
  },
];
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
              <div className={styles.dropdown}>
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
                <span className={styles.typed}>
                  <span className={styles.reader}>We handle the backend.</span>
                  <span aria-hidden="true">
                    {"We handle the backend.".split("").map((letter, index) => (
                      <span
                        key={index}
                        style={{ animationDelay: 320 + index * 65 + "ms" }}
                      >
                        {letter}
                      </span>
                    ))}
                  </span>
                </span>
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
            <span className={styles.kicker}>Client dashboard</span>
            <h2>Give clients the controls they need.</h2>
            <p>
              A studio can publish projects. A gardener can review enquiries. A
              shop can update stock. Each team gets its own admin link.
            </p>
            <div
              className={styles.tabs}
              role="group"
              aria-label="Choose a dashboard example"
            >
              {examples.map(({ name, icon: Icon }, i) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={demo === i}
                  onClick={() => setDemo(i)}
                >
                  <Icon />
                  {name}
                </button>
              ))}
            </div>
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
            {productLinks}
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
