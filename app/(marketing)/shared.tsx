import { ArrowRight, type LucideIcon } from "lucide-react";
import s from "./marketing.module.css";

export function Intro({
  label,
  title,
  children,
  icon: Icon,
}: {
  label: string;
  title: string;
  children: React.ReactNode;
  icon: LucideIcon;
}) {
  return (
    <div className={s.intro}>
      <div>
        <span className={s.label}>{label}</span>
        <h1>{title}</h1>
        <p>{children}</p>
      </div>
      <div className={s.orbit} aria-hidden="true">
        <div>
          <Icon />
        </div>
      </div>
    </div>
  );
}

type Entry = readonly [LucideIcon, string, string, string?, string?];
export function Directory({ items }: { items: readonly Entry[] }) {
  return (
    <div className={s.grid}>
      {items.map(([Icon, name, text, href, link]) => (
        <article key={name}>
          <Icon aria-hidden="true" />
          <h2>{name}</h2>
          <p>{text}</p>
          {href && (
            <a href={href}>
              {link}
              <ArrowRight />
            </a>
          )}
        </article>
      ))}
    </div>
  );
}

export function NextStep({
  title,
  href,
  label,
}: {
  title: string;
  href: string;
  label: string;
}) {
  return (
    <div className={s.next}>
      <h2>{title}</h2>
      <a className={s.button} href={href}>
        {label}
        <ArrowRight aria-hidden="true" />
      </a>
    </div>
  );
}
