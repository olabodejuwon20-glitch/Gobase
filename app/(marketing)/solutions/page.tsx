import { Users, ArrowRight } from "lucide-react";
import { Intro, NextStep } from "../shared";
import { Fieldwork } from "../../fieldwork";
import s from "../marketing.module.css";
export const metadata = {
  title: "Solutions | GoBase",
  description:
    "See how business owners, developers and agencies use GoBase to run stores, connect websites and hand off client work.",
};
const workflows = [
  [
    "business",
    "Business owners",
    "Run a shop from your dashboard.",
    [
      "Import products as drafts. Check each price, photo and stock quantity before publishing.",
      "Connect the catalogue to your storefront and let customers request an order.",
      "Confirm available stock, take payment separately and track delivery in GoBase.",
    ],
    "/docs#store",
    "Connect a store",
  ],
  [
    "developers",
    "Developers",
    "Give a custom site an editor.",
    [
      "Enable Content and Forms for the website. Publish a service description and a test form.",
      "Read the service through the SDK and mount the enquiry form inside your existing layout.",
      "Use Test connection, then give the site owner a client admin invitation.",
    ],
    "/docs",
    "Follow the quickstart",
  ],
  [
    "agencies",
    "Agencies",
    "Hand over one client at a time.",
    [
      "Group websites by client workspace. Register each domain and choose its modules.",
      "Invite the people responsible for each site. Give content editors access to copy and media, and client admins access to enquiries.",
      "Verify the handoff with the client and revoke old access when the team changes.",
    ],
    "/security",
    "Compare site permissions",
  ],
] as const;
export default function Solutions() {
  return (
    <>
      <Intro
        label="Solutions"
        title="From the first build to daily updates."
        icon={Users}
      >
        See how the same workspace supports the person building the website and
        the people running it after launch.
      </Intro>
      <div className={s.content}>
        <div className={s.rows}>
          {workflows.map(([id, role, title, steps, href, label]) => (
            <article id={id} key={id}>
              <div>
                <span className={s.label}>{role}</span>
                <h2>{title}</h2>
              </div>
              <div>
                <ol>
                  {steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
                <a href={href}>
                  {label}
                  <ArrowRight />
                </a>
              </div>
            </article>
          ))}
        </div>
        <Fieldwork />
      </div>
      <NextStep
        title="Which tools do you need?"
        href="/features"
        label="Browse features"
      />
    </>
  );
}
