import type { Metadata } from "next"
import type React from "react"

const title = "Supersonic Rocket · Henry Speiser"
const description =
  "A solid rocket motor built from scratch with Het Satasiya, from sugar motors to APCP, tested on our own thrust stand against its simulation, then launched."

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, type: "article" },
  twitter: { card: "summary_large_image", title, description },
}

export default function RocketLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
