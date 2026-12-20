import { PublicLinks } from "../public-links";
import styles from "../public.module.css";

export const metadata = { robots: { index: false, follow: false } };

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className={styles.page}>
      <a className={styles.brand} href="/">
        GoBase
      </a>
      <PublicLinks />
      {children}
    </main>
  );
}
