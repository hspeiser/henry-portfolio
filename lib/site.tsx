import { projects } from "@/lib/projects"

export const siteUrl = "https://www.henryspeiser.com"
export const siteDescription =
  "Henry Speiser studies electrical engineering and computer science at UC Berkeley and builds motors, robots, circuit boards and rockets. Projects, resume and contact."

const person = { "@type": "Person", "@id": `${siteUrl}/#henry`, name: "Henry Speiser", url: siteUrl }

function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", ...data }).replace(/</g, "\\u003c") }}
    />
  )
}

export function PersonJsonLd() {
  return (
    <JsonLd
      data={{
        ...person,
        description: siteDescription,
        image: `${siteUrl}/profile-photo.png`,
        affiliation: { "@type": "CollegeOrUniversity", name: "University of California, Berkeley" },
        knowsAbout: ["Software", "Electronics", "Mechanical engineering", "PCB design", "Embedded systems", "Robotics"],
        sameAs: ["https://github.com/hspeiser", "https://www.linkedin.com/in/henryspeiser/"],
      }}
    />
  )
}

export function ProjectJsonLd({ slug }: { slug: string }) {
  const project = projects.find((p) => p.slug === slug)
  if (!project) return null
  return (
    <JsonLd
      data={{
        "@type": "CreativeWork",
        name: project.title,
        description: project.description,
        url: `${siteUrl}/projects/${slug}`,
        image: new URL(project.imageUrl, siteUrl).href,
        keywords: project.tags.join(", "),
        contributor: person,
        sameAs: [project.githubUrl, project.demoUrl, project.paperUrl].filter(Boolean),
      }}
    />
  )
}
