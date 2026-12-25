import { Mail, ArrowRight } from "lucide-react";
import { Intro, NextStep } from "../shared";
import { supportEmail } from "../../site-info";
import s from "../marketing.module.css";
export const metadata = {
  title: "Contact | GoBase",
  description:
    "Find the right contact for pilot access, account help, security and privacy at GoBase.",
};
const topics = [
  [
    "pilot",
    "Pilot and pricing",
    "Tell us how many websites you manage, how you built them and what your team needs to do. Include your expected launch date if you have one.",
  ],
  [
    "account",
    "Account and setup help",
    "For a technical issue, include the website domain, what you tried, the approximate time and any request ID. If an invitation has expired, ask the workspace owner for a new one.",
  ],
  [
    "security",
    "Security and privacy",
    "Describe the concern in general terms and include the affected website. Keep passwords, keys, invitation codes, reset links and customer records out of your message.",
  ],
] as const;
export default function Contact() {
  const email = supportEmail();
  return (
    <>
      <Intro label="Contact" title="Get in touch with GoBase." icon={Mail}>
        For a purchase, booking or enquiry, contact the business on the website
        you used. For help with GoBase, choose a topic below.
      </Intro>
      <div className={s.content}>
        <div className={s.rows}>
          {topics.map(([id, title, body]) => (
            <article key={id} id={id}>
              <h2>{title}</h2>
              <div>
                <p>{body}</p>
                {email && (
                  <p>
                    <a
                      href={
                        "mailto:" +
                        email +
                        "?subject=" +
                        encodeURIComponent(title)
                      }
                    >
                      {email}
                      <ArrowRight />
                    </a>
                  </p>
                )}
                <a href="/support#contact">
                  Open a support ticket after sign-in <ArrowRight />
                </a>
              </div>
            </article>
          ))}
        </div>
        {!email && (
          <p>
            Without an account, use your GoBase onboarding contact or ask the
            person who invited you. A public email address is not yet available.
          </p>
        )}
      </div>
      <NextStep
        title="Looking for a quick answer?"
        href="/faq"
        label="Browse FAQs"
      />
    </>
  );
}
