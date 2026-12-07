"use client"

import { cn } from "@/lib/utils"
import { Label, mono } from "@/components/notebook"
import { useWidth } from "@/components/motor/charts"

// Commits per hour over the weekend, straight from the repo's git log.

const START = -6 // Friday 6 pm, hours from Saturday midnight
const END = 39 // Sunday 3 pm

const TICKS = [
  { at: -6, label: "Fri 6 pm", short: "Fri" },
  { at: 0, label: "Sat 12 am", short: "Sat" },
  { at: 12, label: "Sat 12 pm", short: "noon" },
  { at: 24, label: "Sun 12 am", short: "Sun" },
  { at: 36, label: "Sun 12 pm", short: "noon" },
]

export default function CommitTimeline({ hours, notes }: { hours: number[]; notes: { at: number; when: string; msg: string }[] }) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const w = Math.max(width, 280)
  const h = w < 480 ? 206 : 190
  const narrow = w < 480
  const m = { l: 8, r: 8, t: narrow ? 50 : 34, b: 26 }
  const iw = w - m.l - m.r
  const ih = h - m.t - m.b
  const sx = (v: number) => m.l + ((v - START) / (END - START)) * iw

  const bins = Array.from({ length: END - START }, (_, i) => hours.filter((x) => x >= START + i && x < START + i + 1).length)
  const max = Math.max(...bins)
  const bw = iw / bins.length

  return (
    <figure className="rounded-2xl bg-card p-4 md:p-6">
      <Label>Commits per hour, Friday night to Sunday afternoon</Label>
      <p className="mb-4 mt-1.5 max-w-xl text-lg font-medium leading-snug tracking-[-0.01em] md:text-xl">
        {hours.length} commits. From noon on Saturday, the longest break was from 1 am to 4:31 am on Sunday.
      </p>
      <div ref={ref} className="w-full">
        {width > 0 && (
          <svg width={w} height={h} className="block">
            {/* nights */}
            <rect x={sx(0)} y={m.t} width={sx(7) - sx(0)} height={ih} fill="rgba(241,240,236,0.035)" />
            <rect x={sx(24)} y={m.t} width={sx(31) - sx(24)} height={ih} fill="rgba(241,240,236,0.035)" />
            {bins.map((c, i) =>
              c ? (
                <rect
                  key={i}
                  x={m.l + i * bw + 1}
                  y={m.t + ih - (c / max) * ih}
                  width={Math.max(1, bw - 2)}
                  height={(c / max) * ih}
                  fill="#ff4a2e"
                  opacity={0.85}
                  rx={1}
                />
              ) : null,
            )}
            <line x1={m.l} x2={m.l + iw} y1={m.t + ih} y2={m.t + ih} stroke="rgba(241,240,236,0.45)" strokeWidth={0.75} />
            {notes.map((n, i) => {
              const cy = narrow && i % 2 === 1 ? 28 : 10
              return (
                <g key={n.at}>
                  <line x1={sx(n.at)} x2={sx(n.at)} y1={cy + 4} y2={m.t + ih} stroke="rgba(241,240,236,0.35)" strokeDasharray="2 3" />
                  <circle cx={sx(n.at)} cy={cy} r={8} fill="#f1f0ec" />
                  <text x={sx(n.at)} y={cy + 3.5} fontSize={10} textAnchor="middle" fill="#0c0c0b" className={mono.className}>
                    {i + 1}
                  </text>
                </g>
              )
            })}
            {TICKS.filter((t) => !narrow || t.at !== START).map((t) => (
              <text
                key={t.at}
                x={sx(t.at)}
                y={h - 6}
                fontSize={10}
                textAnchor={t.at === START ? "start" : sx(t.at) > w - 34 ? "end" : "middle"}
                fill="rgba(241,240,236,0.45)"
                className={mono.className}
              >
                {narrow ? t.short : t.label}
              </text>
            ))}
          </svg>
        )}
      </div>
      <ol className="mt-5 grid gap-x-8 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
        {notes.map((n, i) => (
          <li key={n.at} className="flex items-baseline gap-3">
            <span className={cn(mono.className, "flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-foreground text-[10px] text-background")}>{i + 1}</span>
            <span className="min-w-0">
              <span className={cn(mono.className, "block text-[11px] uppercase tracking-[0.06em] text-foreground/50")}>{n.when}</span>
              <span className={cn(mono.className, "text-[13px] text-foreground/90")}>&ldquo;{n.msg}&rdquo;</span>
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-sm leading-relaxed text-foreground/60">Shaded bands are midnight to 7 am. Commit messages are copied exactly from the repo.</p>
    </figure>
  )
}
