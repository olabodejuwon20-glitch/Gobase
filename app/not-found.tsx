import { Compass } from "lucide-react";
import { Intro, NextStep } from "./(marketing)/shared";
import { SiteShell } from "./site-shell";
export default function NotFound() {
  return (
    <SiteShell>
      <Intro
        label="Error 404"
        title="We couldn’t find that page."
        icon={Compass}
      >
        Check the address or return to GoBase. If you’re following a private
        invitation, ask the workspace owner to confirm the link.
      </Intro>
      <NextStep
        title="Pick up where you left off."
        label="Back to GoBase"
        href="/"
      />
    </SiteShell>
  );
}
