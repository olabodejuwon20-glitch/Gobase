import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import garden from "../examples/fieldwork-garden-demo/garden.jpg";
import { demoUrl } from "./site-info";
import styles from "./landing.module.css";

export function Fieldwork() {
  return (
    <div className={styles.fieldwork} data-reveal>
      <Image
        src={garden}
        alt="A terracotta path through the Fieldwork demo garden"
        sizes="(max-width: 800px) 88vw, 600px"
      />
      <div>
        <span className={styles.kicker}>Connected website · Live demo</span>
        <h2>Fieldwork Garden Studio</h2>
        <p>
          See a garden studio publish its services from GoBase and collect
          project enquiries on its own website. Use fictional details if you try
          the form.
        </p>
        <a
          className={styles.more}
          href={demoUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          Visit the demo site <ArrowUpRight aria-label="opens in a new tab" />
        </a>
      </div>
    </div>
  );
}
