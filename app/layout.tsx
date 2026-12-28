import type React from "react"
import type { Metadata } from "next"
import "./globals.css"
import { Toaster } from "@/components/ui/toaster"
import { Analytics } from "@vercel/analytics/react"
import { SpeedInsights } from "@vercel/speed-insights/next"
import PostHogInit from "@/components/posthog-init"
import { sans } from "@/components/notebook"
import { PersonJsonLd, siteDescription, siteUrl } from "@/lib/site"


export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Henry Speiser",
  description: siteDescription,
  alternates: { canonical: "./" },
  keywords: [
    "Henry Speiser",
    "Engineer",
    "Builder",
    "Software Engineer",
    "Electronics",
    "Mechanical Engineering",
    "Portfolio",
    "Projects",
    "Rockets",
    "PCB Design",
    "Embedded Systems",
    "3D Printing",
  ],
  authors: [{ name: "Henry Speiser", url: siteUrl }],
  creator: "Henry Speiser",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: siteUrl,
    title: "Henry Speiser",
    description: siteDescription,
    siteName: "Henry Speiser Portfolio",
  },
  twitter: {
    card: "summary_large_image",
    title: "Henry Speiser",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" suppressHydrationWarning className="dark">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0" />
      </head>
      <body className={`${sans.className} notebook antialiased selection:bg-signal selection:text-white`}>
        <PersonJsonLd />
        {children}
        <Toaster />
        <Analytics />
        <SpeedInsights />
        <PostHogInit />
      </body>
    </html>
  )
}
