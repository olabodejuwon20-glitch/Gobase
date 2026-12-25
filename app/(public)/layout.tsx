import { SiteShell } from "../site-shell";
import styles from "../public.module.css";

export const metadata = { robots: { index: false, follow: false } };

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SiteShell>
      <div className={styles.paper}>
        <div className={styles.page}>{children}</div>
      </div>
    </SiteShell>
  );
}
