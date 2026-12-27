import { siteUrl } from "@/lib/site"

export const revalidate = 60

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
  const response = await fetch("https://raw.githubusercontent.com/hspeiser/resume/main/resume.tex", { next: { revalidate: 60 } }).catch(() => null)
  const text = response?.ok ? toText(await response.text()) : null
  // A stray command means the LaTeX changed shape, so send people to the PDF instead of a garbled resume.
  if (!text || /\\[a-zA-Z]/.test(text)) return Response.redirect(`${siteUrl}/resume`, 307)
  const head = `# Henry Speiser\n\nGitHub: https://github.com/hspeiser\nLinkedIn: https://www.linkedin.com/in/henryspeiser/\nContact: ${siteUrl}/#contact`
  return new Response(`${head}\n\n${text}\n`, { headers: { "Content-Type": "text/plain; charset=utf-8" } })
}
