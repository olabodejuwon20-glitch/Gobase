import styles from "./public.module.css";

export function PublicLinks() {
  return (
    <nav className={styles.links} aria-label="Help and policies">
      <a href="/support">Support</a>
      <a href="/privacy">Privacy</a>
      <a href="/terms">Terms</a>
      <a href="/cookies">Cookies</a>
    </nav>
  );
}
