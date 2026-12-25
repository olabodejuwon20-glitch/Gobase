import { CircleHelp } from "lucide-react";
import { Intro, NextStep } from "../shared";
import { Questions } from "../../questions";
import s from "../marketing.module.css";
export const metadata = {
  title: "Frequently asked questions | GoBase",
  description:
    "Answers about connecting websites, pricing, client roles, payments, imports and account access.",
};
export default function FAQ() {
  return (
    <>
      <Intro label="FAQs" title="Questions about GoBase?" icon={CircleHelp}>
        Find out what you need to connect a site, what your clients can see and
        how the current pilot works.
      </Intro>
      <div className={s.narrow}>
        <Questions />
      </div>
      <NextStep
        title="Still have a question?"
        href="/contact"
        label="Contact GoBase"
      />
    </>
  );
}
