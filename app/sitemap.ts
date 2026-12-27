import type { MetadataRoute } from "next"
import { projects } from "@/lib/projects"
import { siteUrl } from "@/lib/site"

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/resume", "/resume.txt", ...projects.map((p) => `/projects/${p.slug}`)].map((path) => ({ url: siteUrl + path }))
}
