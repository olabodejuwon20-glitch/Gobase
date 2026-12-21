import {Helpdesk} from "../../helpdesk";
export const metadata = { title: "Support | GoBase" };
export default function Support() {
  const address = process.env.GOBASE_SUPPORT_EMAIL?.trim();
  return (
    <>
      <h1>How can we help?</h1>
      <p>
        For orders, bookings or enquiries, contact the business through the
        website where you submitted your request. Include your reference number
        if you have one.
      </p>
      <h2>Signing in</h2>
      <p>
        On the <a href="/#sign-in">GoBase sign-in page</a>, select Forgot password and
        enter your account email. Use the newest reset link. If you enabled
        two-factor authentication, use a fresh code from your authenticator app.
        A password reset still requires that code.
      </p>
      <h2 id="invitations">Accepting an invitation</h2>
      <p>
        Open your website admin link and sign in with the invited address. Enter
        the private invitation code. If it has expired, ask the workspace owner
        for a new invitation. Invitations expire after 24 hours.
      </p>
      <h2>Published changes are missing</h2>
      <p>
        Check the selected website and environment. Confirm the entry or product
        is published in Production. For content feeds, check that public content
        is enabled. Then use Test connection in the website’s integration
        settings.
      </p>
      <h2>Account data and deletion</h2>
      <p>
        Open Data and privacy in Account or your client portal. You can download
        your account details and submit or cancel a deletion request. A reviewer
        must resolve ownership of shared sites before closing the account.
      </p>
      <h2 id="contact">Contact support</h2>
      <Helpdesk />
      <p>
        For account access, privacy or security concerns, include the website
        domain, approximate time and any request ID. Keep passwords, API keys,
        invitation codes, customer records and reset links out of your message.
      </p>
      {address && /^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(address) ? (
        <a href={"mailto:" + address}>{address}</a>
      ) : (
        <p>
          During the pilot, use your existing GoBase onboarding contact. For
          help with a client dashboard, contact the person who invited you.
        </p>
      )}
    </>
  );
}
