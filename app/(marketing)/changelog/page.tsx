import { History } from "lucide-react";
import { Intro, NextStep } from "../shared";
import s from "../marketing.module.css";
export const metadata = {
  title: "Changelog | GoBase",
  description:
    "Follow product changes in the GoBase pilot, including client access, private media and setup guides.",
};
const changes = [
  [
    "2026-12-21",
    "Private previews and support",
    "Private media previews now use the signed-in session. The dashboard releases previews when you close them or move away. Signed-in users can follow their support conversations in GoBase.",
  ],
  [
    "2026-12-21",
    "Interactive product tour",
    "Explore ten examples on the homepage, from publishing content to handing a site over to a client. The new navigation groups features and solutions by task.",
  ],
  [
    "2026-12-20",
    "Guided setup and imports",
    "Choose a setup for a business owner, developer or agency. Preview content and product imports, check for duplicates and save drafts for review.",
  ],
  [
    "2026-12-20",
    "Account controls",
    "Set up two-factor authentication, export account details or submit a deletion request. Website owners can review older enquiries before removing them.",
  ],
] as const;
export default function Changelog() {
  return (
    <>
      <Intro label="Changelog" title="What’s changed in GoBase." icon={History}>
        Highlights from the pilot build. Availability depends on your workspace
        configuration and deployment.
      </Intro>
      <div className={s.narrow}>
        <div className={s.timeline}>
          {changes.map(([date, title, body]) => (
            <article key={title}>
              <time dateTime={date}>
                {new Date(date).toLocaleDateString("en-GB", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                  timeZone: "UTC",
                })}
              </time>
              <h2>{title}</h2>
              <p>{body}</p>
            </article>
          ))}
        </div>
      </div>
      <NextStep
        title="Curious about future plans?"
        href="/roadmap"
        label="Explore the roadmap"
      />
    </>
  );
}
