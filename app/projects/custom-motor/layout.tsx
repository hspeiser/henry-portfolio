import type { Metadata } from "next"
import type React from "react"

const title = "Hand-Built Outrunner Motor · Henry Speiser"
const description =
  "A 12 slot, 14 pole outrunner motor designed, simulated, glued and wound by hand, then tested against its own simulation."

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, type: "article", images: ["/motor/cover.jpg"] },
  twitter: { card: "summary_large_image", title, description, images: ["/motor/cover.jpg"] },
}

export default function MotorLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
