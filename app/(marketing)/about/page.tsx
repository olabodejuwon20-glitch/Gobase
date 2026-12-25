import { Orbit } from "lucide-react";
import { Intro, NextStep } from "../shared";
import { Fieldwork } from "../../fieldwork";
import s from "../marketing.module.css";
export const metadata = {
  title: "About | GoBase",
  description:
    "GoBase is a website management workspace by Nexolab Studio for business owners, developers and agencies.",
};
export default function About() {
  return (
    <>
      <Intro
        label="About GoBase"
        title="Built for the work after launch."
        icon={Orbit}
      >
        GoBase is a website management workspace by Nexolab Studio. It brings
        the people building a website and the people running it into the same
        place.
      </Intro>
      <div className={s.content}>
        <div className={s.rows}>
          <article>
            <h2>Why GoBase exists</h2>
            <div>
              <p>
                A client needs to change a service description, add a new
                product or answer an enquiry. Each task should be something they
                can do without waiting for another code release.
              </p>
              <p>
                GoBase gives them a dashboard for those tasks. Developers keep
                their frontend code and choose which parts to connect.
              </p>
            </div>
          </article>
          <article>
            <h2>Where we are today</h2>
            <div>
              <p>
                We’re running a pilot for business owners, developers and
                agencies. Current tools cover content, forms, collections, store
                operations and client access.
              </p>
              <a href="/changelog">See what’s changed</a>
            </div>
          </article>
        </div>
        <Fieldwork />
      </div>
      <NextStep
        title="Have a project in mind?"
        label="Talk to us"
        href="/contact"
      />
    </>
  );
}
