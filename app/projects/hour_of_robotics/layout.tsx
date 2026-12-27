import type { Metadata } from "next"
import type React from "react"
import { ProjectJsonLd } from "@/lib/site"

const title = "Hour of Robotics · Henry Speiser"
const description =
  "A drag and drop block editor that runs in the browser and drives a real robot over ROS 2. Built at RoboHacks at YC, where it took 2nd place."

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, type: "article", images: [{ url: "/robohacks/og.jpg", width: 1200, height: 630, alt: "A row of MARS robots lined up at RoboHacks" }] },
  twitter: { card: "summary_large_image", title, description, images: ["/robohacks/og.jpg"] },
}

export default function HourOfRoboticsLayout({ children }: { children: React.ReactNode }) {
  return <><ProjectJsonLd slug="hour_of_robotics" />{children}</>
}
