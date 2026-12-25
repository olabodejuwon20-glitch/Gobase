import {
  Plug,
  Code2,
  PanelsTopLeft,
  Database,
  Braces,
  FilePenLine,
  ShoppingBag,
} from "lucide-react";
import { Intro, Directory, NextStep } from "../shared";
import s from "../marketing.module.css";
export const metadata = {
  title: "Integrations | GoBase",
  description:
    "Connect a custom site with JavaScript, embeds or REST. Review what the WordPress and Shopify pilots support.",
};
export default function Integrations() {
  return (
    <>
      <Intro
        label="Integrations"
        title="Keep your frontend and your host."
        icon={Plug}
      >
        Connect a single form or build a complete content workflow. You control
        where the code runs and what you publish.
      </Intro>
      <div className={s.content}>
        <Directory
          items={[
            [
              Code2,
              "JavaScript SDK",
              "Use your public website ID to load published entries or products. Trigger an order form inside the storefront.",
              "/docs#content",
              "View SDK examples",
            ],
            [
              PanelsTopLeft,
              "Embeds",
              "Add an enquiry form to an existing page using the generated snippet. Your team reviews submissions in GoBase.",
              "/docs#forms",
              "Add a form",
            ],
            [
              Database,
              "Collections REST API",
              "Use a server-side key to read published records or manage drafts and published data in one environment.",
              "/docs#api",
              "Read the API guide",
            ],
            [
              Braces,
              "Website builders",
              "Copy the guided prompt from Integrations for your site builder. Review the generated changes and test the connection before publishing.",
              "/docs#setup",
              "Set up a website",
            ],
            [
              FilePenLine,
              "WordPress pilot",
              "Use an HTTPS site and application password to edit posts and pages manually. The host must allow cross-origin REST requests. Background sync is outside this pilot.",
            ],
            [
              ShoppingBag,
              "Shopify pilot",
              "Update product titles, stock by location and order notes with authorised app access. Testing has used a simulated API. Live store verification is pending.",
            ],
          ]}
        />
      </div>
      <NextStep
        title="Need help choosing a connection?"
        href="/contact"
        label="Contact GoBase"
      />
    </>
  );
}
