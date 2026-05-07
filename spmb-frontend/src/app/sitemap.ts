import type { MetadataRoute } from "next";
import { getAbsoluteUrl, publicSiteLinks } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();

  return publicSiteLinks.map((item, index) => ({
    url: getAbsoluteUrl(item.path),
    lastModified,
    changeFrequency: index === 0 ? "daily" : "weekly",
    priority: index === 0 ? 1 : 0.7,
  }));
}

