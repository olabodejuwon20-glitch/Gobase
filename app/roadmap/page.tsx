import Link from "next/link";
import { BrandMark } from "../brand-mark";
import styles from "./roadmap.module.css";

const sections: { title: string; items: string[] }[] = [
  { title: "Core backend", items: ["Visual database builder with fields, relationships and validation", "Advanced REST APIs with filtering, pagination and sorting", "Authentication for connected websites: email, Google, passwordless, OTP and social sign-in", "Record and collection-level access control", "Real-time website updates", "Cloud functions", "Webhooks", "Automated backups, restoration and version history", "Migration from CSV, JSON, Firebase, Supabase and databases", "API request history, latency, errors and usage"] },
  { title: "Website integration", items: ["Optional GitHub connection and deployment workflow", "Official SDKs for JavaScript, React, Next.js, Vue, Flutter, React Native, Python, PHP and Node.js", "AI-assisted integration guides for Codex, Claude Code, Cursor, Lovable, Bolt, Replit, v0 and Windsurf", "GoBase MCP server with scoped permissions and approval controls"] },
  { title: "Commerce", items: ["Paystack, Flutterwave and Stripe payments", "Server-side payment verification", "Stock reservation and automatic deduction", "Product variants and SKUs", "Discount codes and coupons", "Abandoned cart recovery", "Shipping zones and delivery fees", "Invoices and receipts", "Refunds", "Reviews and ratings", "Wishlists", "Loyalty programmes", "Multi-currency support", "Multi-vendor marketplace"] },
  { title: "WhatsApp commerce", items: ["WhatsApp checkout", "Automated order notifications and confirmations", "Product catalogue sharing", "Customer follow-ups", "Abandoned cart reminders", "WhatsApp Business API integration", "Order tracking links"] },
  { title: "Client and agency dashboards", items: ["Dedicated developer and client dashboard experiences", "Custom logos, colours and admin domains", "Eligible-plan branding controls", "Client module permissions", "Multi-client website management", "Website ownership transfer"] },
  { title: "Visual CMS", items: ["Editable banners, images, text, menus, testimonials, FAQs and blog posts", "Services, teams, contact information, social links, SEO and announcements", "On-site visual editing and preview", "Drafts, scheduled publishing and rollback"] },
  { title: "GoBase AI", items: ["Product description and marketing copy generation", "Sales analysis, business intelligence and inventory forecasting", "SEO recommendations", "Database creation and integration troubleshooting", "Approval before publishing, price changes, deletion or contacting customers"] },
  { title: "Analytics and reports", items: ["Visitors, page views, sources, devices, locations and popular pages", "Revenue, sales, conversions, best sellers and returning customers", "Order value, abandoned carts, profit margins and revenue comparisons", "PDF, Excel and CSV exports"] },
  { title: "Security and reliability", items: ["Two-factor authentication and granular roles", "API key rotation and expiry", "Rate limiting, audit logs and session management", "Encryption and workspace isolation", "Automated backups and disaster recovery tests", "Webhook signatures and server-side payment verification", "Uptime monitoring and public status page", "Privacy controls supporting applicable Nigerian and European requirements"] },
  { title: "Industry templates", items: ["E-commerce", "School management", "Real estate", "Restaurant", "Hotel", "Healthcare with protected patient records", "Portfolio", "Church", "SaaS", "Logistics", "NGO", "Marketplace"] },
  { title: "Developer experience", items: ["Public documentation and interactive API playground", "Complete SDK guides and OpenAPI specification", "Tutorials, example projects and copyable snippets", "Error explanations and API versioning", "Developer CLI and GitHub integration", "Changelog, community and support portal"] },
  { title: "Automation and integrations", items: ["Visual workflows for orders, inventory, invoices and notifications", "WhatsApp, Paystack, Flutterwave and Stripe", "Google Sheets, Drive and Gmail", "Mailchimp, Resend, Telegram and Slack", "Zapier, n8n, Vercel, GitHub and Cloudinary"] },
];

export default function Roadmap() {
  return <main className={styles.page}>
    <header className={styles.header}><Link href="/"><BrandMark /> GoBase</Link><Link href="/">Back to GoBase</Link></header>
    <section className={styles.hero}>
      <span>PRODUCT DIRECTION</span>
      <h1>Where GoBase is going.</h1>
      <p>This roadmap describes planned expansion, not features available in the current release. Scope and order may change as we test with developers, agencies and business owners.</p>
      <Link href="/">Explore GoBase today →</Link>
    </section>
    <section className={styles.current}>
      <div><strong>Available today</strong><p>Website registration, browser integration, managed content, forms, product and order requests, team access and client handoff.</p></div>
      <div><strong>Pilot connectors</strong><p>WordPress and Shopify connections are pilots. Verify the supported actions for your site before relying on them.</p></div>
    </section>
    <section className={styles.directory} aria-label="Planned capabilities">
      <div className={styles.intro}><span>PLANNED EXPANSION</span><h2>Explore the full plan</h2><p>These are proposed capabilities. The status applies to every item below.</p></div>
      <div className={styles.grid}>{sections.map(section => <article key={section.title}><h3>{section.title}</h3><ul>{section.items.map(item => <li key={item}>{item}</li>)}</ul></article>)}</div>
    </section>
    <footer className={styles.footer}><Link href="/">GoBase</Link><span>Build the website. We handle the backend.</span></footer>
  </main>;
}
