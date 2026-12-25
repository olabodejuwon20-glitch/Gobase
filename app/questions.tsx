import { Plus } from "lucide-react";
import s from "./landing.module.css";

const questions = [
  [
    "Do I need to rebuild my website?",
    <>
      Keep your design, domain and hosting. Add a snippet to your existing site
      or ask your developer to connect the parts you want to manage. See{" "}
      <a href="/integrations">integration options</a>.
    </>,
  ],
  [
    "Can my client manage just one site?",
    <>
      Yes. Create an invitation for their website and choose a role. Send the
      private admin link and one-time code to the invited person. The code
      expires after 24 hours.
    </>,
  ],
  [
    "Does GoBase take payments?",
    <>
      GoBase records order requests and tracks stock. Your business collects
      payment separately and can mark an order as paid in the dashboard.
    </>,
  ],
  [
    "How much does GoBase cost?",
    <>
      GoBase is in pilot. Public prices and plan limits have yet to be
      announced. Check <a href="/pricing">pilot access</a> before planning a
      rollout.
    </>,
  ],
  [
    "Can I bring existing content or products?",
    <>
      Yes. Import content from CSV or JSON and preview it before saving drafts.
      The product importer also supports JavaScript data files. Review images,
      stock and duplicates before publishing.
    </>,
  ],
  [
    "Which platforms can I connect?",
    <>
      Custom sites can use the browser SDK, embeds and REST API. WordPress
      editing and Shopify management are limited pilots. Check{" "}
      <a href="/integrations">what each connector supports</a>.
    </>,
  ],
  [
    "Who can read form submissions?",
    <>
      The workspace owner and client admins assigned to the site can review
      enquiries. Viewers and content editors cannot read submissions.
    </>,
  ],
  [
    "Where do I put an API key?",
    <>
      Keep private keys on your server. The JavaScript SDK uses a public website
      ID. Use a separate key for each site and environment, and revoke unused
      keys. See the <a href="/docs#api">REST guide</a>.
    </>,
  ],
  [
    "How do I recover access?",
    <>
      Choose Forgot password at <a href="/#sign-in">sign-in</a> and use the
      newest email link. If you enabled two-factor authentication, you still
      need your authenticator. For further help, visit{" "}
      <a href="/support">Support</a>.
    </>,
  ],
  [
    "How do I export or delete my account?",
    <>
      Open Account → Data and privacy to download account details or submit a
      deletion request. Site ownership needs review before deletion. Read the{" "}
      <a href="/privacy">privacy policy</a> for details.
    </>,
  ],
] as const;

export function Questions({ compact = false }: { compact?: boolean }) {
  return (
    <div className={s.questions}>
      {questions.slice(0, compact ? 4 : undefined).map(([title, body]) => (
        <details key={title}>
          <summary>
            {title}
            <Plus aria-hidden="true" />
          </summary>
          <p>{body}</p>
        </details>
      ))}
    </div>
  );
}
