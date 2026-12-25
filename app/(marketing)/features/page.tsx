import {
  Blocks,
  FilePenLine,
  Images,
  Mail,
  ShoppingBag,
  Package,
  Database,
  Upload,
  Globe2,
  Users,
} from "lucide-react";
import { Intro, Directory, NextStep } from "../shared";
import s from "../marketing.module.css";
export const metadata = {
  title: "Features | GoBase",
  description:
    "Explore website content, media, forms, products, inventory, collections and client access in GoBase.",
};
export default function Features() {
  return (
    <>
      <Intro
        label="Product features"
        title="One workspace for your websites."
        icon={Blocks}
      >
        Choose the tools each site needs. A studio can start with a portfolio
        and a contact form. A shop can add a catalogue, inventory and order
        requests.
      </Intro>
      <div className={s.content}>
        <Directory
          items={[
            [
              FilePenLine,
              "Content",
              "Write a post, save a draft and publish it to your site’s content feed when it’s ready.",
              "/docs#content",
              "Read published entries",
            ],
            [
              Images,
              "Media library",
              "Keep website files private to the team. Upload JPEG, PNG or WebP images up to 5 MiB each. Store catalogue photos are public.",
              "/security",
              "Check visibility",
            ],
            [
              Mail,
              "Forms & enquiries",
              "Choose required fields, embed a form and review responses with the site’s client admins.",
              "/docs#forms",
              "Embed a form",
            ],
            [
              ShoppingBag,
              "Products & stock",
              "Set prices, add photos and track quantities by variant. Confirming an order deducts stock.",
              "/docs#store",
              "Connect a catalogue",
            ],
            [
              Package,
              "Order requests",
              "Let customers request products from your site. Review the request, collect payment separately and update fulfilment.",
              "/solutions#business",
              "See the store workflow",
            ],
            [
              Database,
              "Collections",
              "Define fields for records like property listings or team profiles. Manage them from your server with scoped keys.",
              "/docs#api",
              "Use the REST API",
            ],
            [
              Upload,
              "Imports",
              "Preview content and products from CSV or JSON, check duplicates and save drafts without replacing your current site.",
              "/docs#import",
              "Plan an import",
            ],
            [
              Globe2,
              "Multiple websites",
              "Organise client sites by workspace and switch between Development, Staging and Production.",
              "/solutions#agencies",
              "Organise client work",
            ],
            [
              Users,
              "Client access",
              "Invite a viewer, content editor or client admin to a specific site. Review activity and remove access when the project ends.",
              "/security",
              "Compare roles",
            ],
          ]}
        />
      </div>
      <NextStep
        title="Already have a website?"
        label="See integrations"
        href="/integrations"
      />
    </>
  );
}
