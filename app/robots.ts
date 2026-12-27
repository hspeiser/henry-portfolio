import type { MetadataRoute } from "next"
import { siteUrl } from "@/lib/site"

// Everything is public, AI crawlers included.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/" }, sitemap: `${siteUrl}/sitemap.xml` }
}
