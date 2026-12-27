import type { Metadata } from "next"
import type React from "react"
import { ProjectJsonLd } from "@/lib/site"

const title = "Supersonic Rocket · Henry Speiser"
const description =
  "A solid rocket motor built from scratch with Het Satasiya, from sugar motors to APCP, tested on our own thrust stand against its simulation, then launched."

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, type: "article", images: [{ url: "/rocket/og.jpg", width: 1200, height: 630, alt: "The rocket lifting off the launch pad" }] },
  twitter: { card: "summary_large_image", title, description, images: ["/rocket/og.jpg"] },
}

export default function RocketLayout({ children }: { children: React.ReactNode }) {
  return <><ProjectJsonLd slug="custom-rocket" />{children}</>
}
