import type { Metadata } from "next"
import type React from "react"
import { ProjectJsonLd } from "@/lib/site"

const title = "AI Grand Prix · Henry Speiser"
const description =
  "Autonomous drone racing from a camera and an IMU. 25th of 3,000+ teams in Anduril and DCL's AI Grand Prix with a 35.37 second lap."

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, type: "article", images: [{ url: "/aigp/og.jpg", width: 1200, height: 630, alt: "The drone's camera with two gates locked by the localizer" }] },
  twitter: { card: "summary_large_image", title, description, images: ["/aigp/og.jpg"] },
}

export default function AigpLayout({ children }: { children: React.ReactNode }) {
  return <><ProjectJsonLd slug="ai-grand-prix" />{children}</>
}
