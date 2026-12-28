import { siteUrl } from "@/lib/site"

export const dynamic = "force-dynamic"

// The LaTeX that resume.pdf is built from, turned into plain text so it can be read without a PDF parser.
function toText(tex: string) {
  const start = tex.indexOf("\\section{Education}")
  const end = tex.indexOf("\\end{document}")
  if (start < 0 || end < start) return null
  let s = tex.slice(start, end)
    .replace(/(^|[^\\])%.*$/gm, "$1")
    .replace(/\\resumeSubheading\s*/g, "@@")
    .replace(/\\resumeItem\s*\{/g, "- {")
    .replace(/\\resume\w+/g, "")
    .replace(/\\begin\{tabular\*\}.*$/gm, "")
    .replace(/\\(begin|end)\{[^}]*\}(\[[^\]]*\])?/g, "")
    .replace(/\\section\{([^}]*)\}/g, "\n## $1\n")
    .replace(/\\quad/g, ":")
    .replace(/\\(textbf|textit|small|item)\b/g, "")
    .replace(/ & /g, "\n")
    .replace(/\\\\/g, "\n")
    .replace(/\$\|\$/g, "|")
    .replace(/~/g, " ")
    .replace(/--/g, "-")
    .replace(/\\([&%$#_])/g, "$1")
  s = s.replace(/@@\{(.*)\}\{(.*)\}\s*\{(.*)\}\{(.*)\}/g, "\n### $1, $2\n$3, $4")
  return s
    .replace(/[{}]/g, "")
    .split("\n").map((line) => line.trim().replace(/ +:/, ":").replace(/\s+/g, " ")).join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

export async function GET() {
  const response = await fetch("https://raw.githubusercontent.com/hspeiser/resume/main/resume.tex", { cache: "no-store" }).catch(() => null)
  const text = response?.ok ? toText(await response.text()) : null
  // A stray command means the LaTeX changed shape, so send people to the PDF instead of a garbled resume.
  // Never cached, so one failed fetch can't stick around.
  if (!text || /\\[a-zA-Z]/.test(text)) {
    return new Response(null, { status: 307, headers: { Location: `${siteUrl}/resume`, "Cache-Control": "no-store" } })
  }
  const head = `# Henry Speiser\n\nGitHub: https://github.com/hspeiser\nLinkedIn: https://www.linkedin.com/in/henryspeiser/\nContact: ${siteUrl}/#contact`
  return new Response(`${head}\n\n${text}\n`, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      // Same as the PDF: the CDN holds it for a minute so a new push shows up fast
      "Cache-Control": "public, max-age=0, must-revalidate, s-maxage=60",
    },
  })
}
