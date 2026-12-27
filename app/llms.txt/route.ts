import { projects } from "@/lib/projects"
import { siteDescription, siteUrl } from "@/lib/site"

export const dynamic = "force-static"

// A plain text index of the site for AI agents, built from the same project list as the homepage.
export function GET() {
  const list = projects.map((p) => {
    const links = [["Code", p.githubUrl], ["Demo", p.demoUrl], ["Paper", p.paperUrl]].filter(([, url]) => url)
    return [
      `- [${p.title}](${siteUrl}/projects/${p.slug}): ${p.description}`,
      `  Skills: ${p.tags.filter((t) => t !== "WORK IN PROGRESS").join(", ")}`,
      ...links.map(([label, url]) => `  ${label}: ${url}`),
    ].join("\n")
  })
  const body = `# Henry Speiser

> ${siteDescription}

## Resume and contact

- [Resume as text](${siteUrl}/resume.txt): education, work experience and skills
- [Resume as PDF](${siteUrl}/resume)
- [GitHub](https://github.com/hspeiser)
- [LinkedIn](https://www.linkedin.com/in/henryspeiser/)
- [Contact](${siteUrl}/#contact): email address

## Projects

${list.join("\n")}
`
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } })
}
