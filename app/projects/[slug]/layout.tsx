import type { Metadata } from "next"
import type React from "react"
import { notFound } from "next/navigation"
import { splitTitle } from "@/components/notebook"
import { projects } from "@/lib/projects"
import { ProjectJsonLd } from "@/lib/site"

type Params = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params
  const project = projects.find((p) => p.slug === slug)
  if (!project) return {}
  const title = `${splitTitle(project.title).name} · Henry Speiser`
  const { description, imageUrl } = project
  return {
    title,
    description,
    openGraph: { title, description, type: "article", images: [imageUrl] },
    twitter: { card: "summary_large_image", title, description, images: [imageUrl] },
  }
}

export default async function ProjectLayout({ children, params }: Params & { children: React.ReactNode }) {
  const { slug } = await params
  if (!projects.some((p) => p.slug === slug)) notFound()
  return <><ProjectJsonLd slug={slug} />{children}</>
}
