import type { MetadataRoute } from "next";
import { siteUrl } from "./site-info";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    "",
    "features",
    "solutions",
    "pricing",
    "integrations",
    "docs",
    "security",
    "faq",
    "about",
    "contact",
    "changelog",
    "roadmap",
  ].map((slug) => ({ url: siteUrl + "/" + slug }));
}
