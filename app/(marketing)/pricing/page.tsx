import { ArrowRight, Layers } from "lucide-react";
import { Intro, NextStep } from "../shared";
import s from "../marketing.module.css";
export const metadata = {
  title: "Pricing & pilot access | GoBase",
  description:
    "GoBase is in pilot. Learn how to evaluate GoBase while public plans and prices are pending.",
};
export default function Pricing() {
  return (
    <>
      <Intro label="Pricing" title="GoBase is in pilot." icon={Layers}>
        Public plans, prices and usage limits are still pending. If you’re
        preparing a client proposal, confirm the terms of your pilot before
        quoting a price.
      </Intro>
      <div className={s.content}>
        <div className={s.split}>
          <div>
            <span className={s.label}>Evaluating GoBase</span>
            <h2 className={s.headline}>Start with one site.</h2>
            <p>
              Try a typical task with sample content. Check how your team will
              publish changes, manage enquiries or hand off a client dashboard.
            </p>
            <a href="/solutions">See example workflows</a>
          </div>
          <div className={s.panel}>
            <span className={s.label}>Pilot access</span>
            <h2>Discuss your setup</h2>
            <p>
              Tell us what you need so we can discuss availability and any
              limits for your project.
            </p>
            <ul>
              <li>Number of websites and teammates</li>
              <li>Features and integrations you need</li>
              <li>Expected traffic, storage and launch date</li>
            </ul>
            <a className={s.button} href="/contact#pilot">
              Ask about pilot access <ArrowRight />
            </a>
          </div>
        </div>
      </div>
      <NextStep
        title="Already have an account?"
        href="/#sign-in"
        label="Sign in"
      />
    </>
  );
}
