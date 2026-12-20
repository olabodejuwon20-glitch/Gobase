import styles from "../../public.module.css";
export const metadata = { title: "Cookie policy | GoBase" };
export default function Cookies() {
  return (
    <>
      <p className={styles.draft}>Draft for review</p>
      <h1>Cookie policy</h1>
      <p>
        GoBase uses browser storage to keep you signed in. Local storage saves
        information on your device. Cookies can also travel with web requests.
      </p>
      <h2>Account sessions</h2>
      <p>
        Supabase Auth saves session information in local storage so you can move
        between pages and return to the dashboard. Sign out before leaving a
        shared device. Blocking storage can prevent sign-in from working
        reliably.
      </p>
      <h2>Demo data</h2>
      <p>
        In demo mode, GoBase stores sample workspace changes under{" "}
        <code>gobase-preview</code> in your browser. Use Reset local demo in
        Account to clear these changes.
      </p>
      <h2>Connected websites and hosting</h2>
      <p>
        The GoBase dashboard does not currently include advertising trackers.
        Hosting and security services may use cookies to protect access.
        Connected websites and third-party services have their own cookie
        policies.
      </p>
      <h2>Managing your choices</h2>
      <p>
        Use your browser’s site settings to inspect or clear cookies and local
        storage. Clearing them can sign you out and erase local demo changes.
        Account deletion is available separately under Data and privacy.
      </p>
    </>
  );
}
