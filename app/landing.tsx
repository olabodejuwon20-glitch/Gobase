import {
  ArrowRight,
  Boxes,
  Code2,
  FilePenLine,
  Globe2,
  LockKeyhole,
  Store,
  Users,
} from "lucide-react";
import { modes } from "./roles";
import { BrandMark } from "./brand-mark";
import styles from "./landing.module.css";
import { useEffect, useState } from "react";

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
const capabilities = [
  {
    icon: FilePenLine,
    title: "Content and forms",
    copy: "Publish pages and collect enquiries in one place.",
  },
  {
    icon: Boxes,
    title: "Store management",
    copy: "Manage products, inventory and order requests.",
  },
  {
    icon: LockKeyhole,
    title: "Client access",
    copy: "Invite people to the websites they should manage.",
  },
];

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
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {
    if (!menuOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [menuOpen]);
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <a className={styles.brand} href="/" aria-label="GoBase home">
          <BrandMark /> gobase<span className={styles.dot}>.</span>
        </a>
        <button type="button" className={`${styles.menuToggle} ${menuOpen ? styles.menuActive : ""}`} aria-label={menuOpen ? "Close menu" : "Open menu"} aria-expanded={menuOpen} aria-controls="landing-navigation" onClick={() => setMenuOpen(!menuOpen)}><span /><span /></button>
        <nav id="landing-navigation" aria-label="Main navigation" className={menuOpen ? styles.mobileOpen : ""}>
          <a href="#how-it-works" onClick={() => setMenuOpen(false)}>How it works</a>
          <a href="#who-its-for" onClick={() => setMenuOpen(false)}>Who it’s for</a>
          <a href="#developers" onClick={() => setMenuOpen(false)}>Developers</a>
          <a href="/roadmap" onClick={() => setMenuOpen(false)}>Roadmap</a>
          <a href="#sign-in" onClick={() => setMenuOpen(false)}>Sign in</a>
          <button type="button" onClick={() => {setMenuOpen(false); onCreate();}}>
            Get started <ArrowRight aria-hidden="true" />
          </button>
        </nav>
      </header>
      <main>
        <section className={styles.hero}>
          <div className={styles.heroCard}>
            <div className={styles.heroArc} aria-hidden="true" />
            <div className={styles.heroGrid} aria-hidden="true" />
            <p className={styles.heroEyebrow}>One workspace. All your websites.</p>
            <div className={styles.pipeline} aria-hidden="true">
              <div className={styles.pipelineNode}>
                <span><Globe2 /></span><small>Website</small>
              </div>
              <div className={styles.pipelineBeam} />
              <div className={`${styles.pipelineNode} ${styles.pipelineHub}`}>
                <span><BrandMark /></span><small>GoBase</small>
              </div>
              <div className={styles.pipelineBeam} />
              <div className={styles.pipelineNode}>
                <span><Users /></span><small>Client</small>
              </div>
            </div>
            <div className={styles.heroContent}>
              <h1>Build the website.<br /><span className={styles.typed}>
                <span className={styles.reader}>We handle the backend.</span>
                <span aria-hidden="true">
                  {"We handle the backend.".split("").map((letter, index) => (
                    <span key={index} style={{ animationDelay: (320 + index * 65) + "ms" }}>{letter}</span>
                  ))}
                </span>
              </span></h1>
              <p>Connect an existing website, manage its content and customer requests, then hand its owner a dashboard. Your frontend stays yours.</p>
              <div className={styles.heroActions}>
                <button type="button" onClick={onCreate}>Create your workspace <ArrowRight aria-hidden="true" /></button>
                <a href="#how-it-works">See how it works</a>
              </div>
              <small className={styles.heroNote}>No source upload required · Built for client handoff</small>
            </div>
          </div>
        </section>
        <section className={styles.roleStrip} aria-label="Explore how GoBase works for you">
          <div className={styles.selector}>
            <span>I’m a</span>
            <div role="group" aria-label="Explore workspace types">
              {modes.map((item) => (
                <button type="button" key={item} aria-pressed={mode === item} onClick={() => choose(item)}>{item}</button>
              ))}
            </div>
            <SetupGuide mode={mode} />
          </div>
        </section>
        <section className={styles.productProof} aria-label="GoBase dashboard preview">
          <div className={styles.proofCopy}>
            <span className={styles.kicker}>A CLEAR PLACE TO RUN THE WEBSITE</span>
            <h2>Give clients control without building another dashboard.</h2>
            <p>Keep the site’s design and hosting. GoBase gives the right people a place to manage content, products and requests.</p>
          </div>
          <div
            className={styles.visual}
            aria-label="Illustrative GoBase website dashboard"
          >
            <span className={styles.demoLabel}>Illustrative dashboard preview</span>
            <div className={styles.mockTop}>
              <span className={styles.mockBrand}>
                <BrandMark /> gobase<span className={styles.dot}>.</span>
              </span>
              <span className={styles.mockPill}>Production</span>
            </div>
            <div className={styles.mockBody}>
              <div className={styles.mockSidebar}>
                <span>Overview</span>
                <span>Website</span>
                <span>Content</span>
                <span>Orders</span>
              </div>
              <div className={styles.mockMain}>
                <small>YOUR WORKSPACE</small>
                <h2>Everything in one place.</h2>
                <div className={styles.mockCards}>
                  <div>
                    <span>Websites</span>
                    <b>03</b>
                  </div>
                  <div>
                    <span>Products</span>
                    <b>85</b>
                  </div>
                </div>
                <div className={styles.mockList}>
                  <span>Recent activity</span>
                  <i />
                  <i />
                  <i />
                </div>
              </div>
            </div>
            <div className={styles.floatCard}>
              <span className={styles.floatIcon}>✓</span>
              <div>
                <b>Ready for handover</b>
                <small>Your client gets their own access.</small>
              </div>
            </div>
          </div>
        </section>
        <section className={styles.intro} id="how-it-works">
          <div>
            <span className={styles.kicker}>HOW GOBASE WORKS</span>
            <h2>From finished website to manageable business.</h2>
          </div>
          <ol>
            <li>
              <b>01</b>
              <div>
                <strong>Register your website</strong>
                <p>
                  Choose the features it needs, whether it is a shop, portfolio
                  or service site.
                </p>
              </div>
            </li>
            <li>
              <b>02</b>
              <div>
                <strong>Connect the frontend</strong>
                <p>
                  Use the integration instructions in your website builder or
                  code. Your source stays with you.
                </p>
              </div>
            </li>
            <li>
              <b>03</b>
              <div>
                <strong>Hand over control</strong>
                <p>
                  Invite the owner or team to manage content from their own
                  dashboard.
                </p>
              </div>
            </li>
          </ol>
        </section>
        <section className={styles.audience} id="who-its-for">
          <span className={styles.kicker}>MADE FOR THE WAY YOU WORK</span>
          <h2>One foundation. Different ways to use it.</h2>
          <div className={styles.pathGrid}>
            {paths.map(({ icon: Icon, title, copy }) => (
              <article key={title}>
                <Icon aria-hidden="true" />
                <h3>{title}</h3>
                <p>{copy}</p>
              </article>
            ))}
          </div>
        </section>
        <section className={styles.features}>
          <div>
            <span className={styles.kicker}>ONE CONNECTED WORKSPACE</span>
            <h2>Keep the everyday work moving.</h2>
            <p>
              Give the right people a clear place to work while your existing
              website keeps its own design.
            </p>
          </div>
          <div className={styles.featureGrid}>
            {capabilities.map(({ icon: Icon, title, copy }) => (
              <article key={title}>
                <Icon aria-hidden="true" />
                <div>
                  <h3>{title}</h3>
                  <p>{copy}</p>
                </div>
              </article>
            ))}
          </div>
        </section>
        <section className={styles.developer} id="developers">
          <div>
            <span className={styles.kicker}>FOR DEVELOPERS</span>
            <h2>Connect the site you already built.</h2>
            <p>Register a website, copy its public site ID, and fetch managed content from your frontend. Keep your hosting, design and source code where they are.</p>
            <a href="#how-it-works">See the connection flow <ArrowRight aria-hidden="true" /></a>
          </div>
          <div className={styles.codePanel} aria-label="Example GoBase browser SDK integration">
            <div><span>Browser SDK</span><span>Example code</span></div>
            <pre><code>{`import { createClient } from "https://gobase-silk.vercel.app/gobase.js";

const site = createClient("YOUR_PUBLIC_SITE_ID");
const products = await site.products();

// Render products in your own website design.`}</code></pre>
            <p>Public site IDs are safe for read access. Keep private credentials on your server.</p>
          </div>
        </section>
        <section className={styles.roadmapTeaser}>
          <span className={styles.kicker}>WHAT COMES NEXT</span>
          <h2>A bigger platform is taking shape.</h2>
          <p>Payments, AI assistance, deeper integrations and visual editing are on the product roadmap. Explore the full plan with each capability clearly marked by status.</p>
          <a href="/roadmap">Explore the product roadmap <ArrowRight aria-hidden="true" /></a>
        </section>
        <section className={styles.entry} id="sign-in">
          <div>
            <span className={styles.kicker}>START WITH YOUR WEBSITE</span>
            <h2>Ready to make it easier to manage?</h2>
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
      <footer className={styles.footer}>
        <span>
          <BrandMark /> gobase<span className={styles.dot}>.</span>
        </span>
        <p>One workspace. All your websites.</p>
        <nav aria-label="Footer">
          <a href="/roadmap">Roadmap</a>
          <a href="/support">Support</a>
          <a href="/privacy">Privacy</a>
          <a href="/terms">Terms</a>
          <a href="/cookies">Cookies</a>
        </nav>
      </footer>
    </div>
  );
}
