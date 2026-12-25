import type { MetadataRoute } from "next";
import { siteUrl } from "./site-info";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/admin/", "/console", "/forms/", "/shop/"],
    },
    sitemap: siteUrl + "/sitemap.xml",
  };
}
