import {
  ShieldCheck,
  Fingerprint,
  KeyRound,
  Images,
  History,
  FileLock2,
  Mail,
} from "lucide-react";
import { Intro, Directory, NextStep } from "../shared";
import s from "../marketing.module.css";
export const metadata = {
  title: "Security & permissions | GoBase",
  description:
    "Review website roles, two-factor authentication, media visibility, key scope and reporting guidance.",
};
export default function Security() {
  return (
    <>
      <Intro
        label="Security"
        title="Choose who can do what."
        icon={ShieldCheck}
      >
        Invite people to individual websites and review their access as
        responsibilities change. Each person uses their own account.
      </Intro>
      <div className={s.content}>
        <div className={s.split}>
          <div>
            <span className={s.label}>Access by website</span>
            <h2 className={s.headline}>Pick the smallest role that fits.</h2>
            <p>
              A role applies across the assigned website’s environments. The
              workspace owner manages invitations, API keys and connector setup.
            </p>
          </div>
          <div className={s.roles}>
            <h2>Viewer</h2>
            <p>
              Reads website content, drafts and media. Cannot edit, read
              submissions or see orders.
            </p>
            <h2>Content editor</h2>
            <p>
              Can also edit entries and media. Customer submissions and orders
              stay private.
            </p>
            <h2>Client admin</h2>
            <p>
              Manages content, forms, submissions, collections, products and
              orders. Workspace settings and API keys stay with the owner.
            </p>
          </div>
        </div>
        <Directory
          items={[
            [
              Fingerprint,
              "Two-factor sign-in",
              "Enable an authenticator under Account. Keep a secure backup before switching devices. A password reset still requires your second factor.",
            ],
            [
              Mail,
              "Private invitations",
              "Share the website admin link and a one-time code privately. The invitee signs in with the invited email within 24 hours.",
            ],
            [
              Images,
              "Media visibility",
              "Private library previews require a signed-in session. Published content and catalogue photos can be public. Downloaded copies can remain after revocation.",
            ],
            [
              KeyRound,
              "API keys",
              "Use a separate server-side key for each site and environment. Grant write access only where needed. Revoke a key if it is exposed.",
            ],
            [
              History,
              "Activity and support",
              "Owners can review workspace activity. When reporting an API problem, include the X-Request-ID response header and approximate time. Omit credentials and personal data.",
            ],
            [
              FileLock2,
              "Account data",
              "Open Account → Data and privacy to download your account details or request deletion. Shared website ownership requires review.",
              "/privacy",
              "Read the privacy policy",
            ],
          ]}
        />
      </div>
      <NextStep
        title="Worried about account access?"
        href="/contact#security"
        label="Report a concern"
      />
    </>
  );
}
