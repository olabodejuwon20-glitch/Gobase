import { Layers } from "lucide-react";
import { modes } from "./roles";
import styles from "./landing.module.css";

const guides: Record<string, string> = {
  "Business owner":
    "Register your website, choose what to manage and share the setup instructions with your developer.",
  Developer:
    "Register a site, connect it with a snippet or API, then invite your client to their own dashboard.",
  Agency:
    "Create a workspace for each client, connect their sites and assign team access by website.",
};

export function SetupGuide({ mode }: { mode: string }) {
  return <p aria-live="polite">{guides[mode]}</p>;
}

export function Landing({
  mode,
  choose,
  children,
}: {
  mode: string;
  choose: (value: string) => void;
  children: React.ReactNode;
}) {
  return (
    <div className={styles.landing}>
      <div className={styles.pitch}>
        <strong>
          <Layers aria-hidden="true" /> GoBase
        </strong>
        <h1>
          Build the website.
          <br />
          <span>We handle the backend.</span>
        </h1>
        <p>
          Manage content, enquiries and orders from one dashboard. Connect an
          existing website without sharing its source code.
        </p>
        <div
          className={styles.options}
          role="group"
          aria-label="Explore workspace types"
        >
          {modes.map((item) => (
            <button
              key={item}
              aria-pressed={mode === item}
              onClick={() => choose(item)}
            >
              {item}
            </button>
          ))}
        </div>
        <SetupGuide mode={mode} />
      </div>
      {children}
    </div>
  );
}
