import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  // The authenticated application is not public content.
  return [{ url: "https://www.logistockwms.site/login" }];
}
