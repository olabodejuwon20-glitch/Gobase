import styles from "../../public.module.css";
export const metadata = { title: "Privacy policy | GoBase" };
export default function PrivacyPolicy() {
  return (
    <>
      <p className={styles.draft}>Draft for review</p>
      <h1>Privacy policy</h1>
      <p>
        GoBase helps people manage websites and share access with their teams.
        If you placed an order or submitted a form on a connected website,
        contact that business first. It decides what to collect and how to
        respond.
      </p>
      <h2>What we handle</h2>
      <p>
        We use your email, account ID, sign-in information and security settings
        to authenticate you, recover access and apply website permissions. We
        store workspace names, website domains, team roles and invitations to
        manage collaboration.
      </p>
      <p>
        Website data can include text, images, collection records, enquiries,
        product details, buyer names, contact details and delivery addresses. We
        process these to provide the features enabled by the website operator.
      </p>
      <h2>Who can see data</h2>
      <p>
        Workspace owners assign access to individual sites. Published content
        and catalog photos may be publicly accessible. Anyone with a valid
        signed private media link can view it until the link expires. Copies
        already downloaded may remain available.
      </p>
      <p>
        Vercel hosts the app. Supabase provides authentication, database and
        file storage. When email notifications are configured, Resend processes
        recipient addresses and message contents. Connected platforms such as
        Shopify and WordPress process requests made through their integrations.
      </p>
      <h2>Security and retention</h2>
      <p>
        We record activity such as access changes and API outcomes to
        investigate problems and protect accounts. Logs may include identifiers,
        times and resource titles. Hosting providers may also process network
        and device information.
      </p>
      <p>
        Website owners can remove older enquiries manually. Account deletion
        goes through review because websites may have other users. Shared
        business records, logs and backup copies may remain after an account
        closes.
      </p>
      <h2>Your choices</h2>
      <p>
        Open Account → Data and privacy to export your account details, request
        deletion or cancel a pending request. The export covers your identity,
        owned workspace details and accepted roles. For corrections, broader
        access requests or concerns about how your data is used, see{" "}
        <a href="/support#contact">Support</a>.
      </p>
    </>
  );
}
