"use client"

import { useMemo, useState } from "react"
import { cn } from "@/lib/utils"
import { mono } from "@/components/notebook"
import { INK, useWidth } from "@/components/motor/charts"
import { AIGP_ASSETS, detectorFrames } from "@/lib/aigp"
import data from "@/lib/aigp-data.json"

type Flight = [number, number, number]
const FLIGHTS = data.flights as Flight[]

const axisText = { fontSize: 10, fill: INK.axis }

// Every logged VQ2 flight from Jul 30 to Aug 3: when it flew and the furthest gate it reached.
export function FlightScatter() {
  const [ref, width] = useWidth<HTMLDivElement>()
  const narrow = width < 520
  const h = narrow ? 260 : 340
  const m = { l: narrow ? 30 : 40, r: 12, t: 16, b: 34 }
  const x0 = 16
  const x1 = 101
  const iw = Math.max(10, width - m.l - m.r)
  const ih = h - m.t - m.b
  const sx = (v: number) => m.l + ((v - x0) / (x1 - x0)) * iw
  const sy = (g: number) => m.t + ih - (g / 17) * ih
  // a little jitter on the gate axis so stacked flights read as a band, seeded by index
  const jit = (i: number) => (((i * 9301 + 49297) % 233280) / 233280 - 0.5) * 0.55
  const days = [24, 48, 72, 96]
  const dayName = ["Jul 31", "Aug 1", "Aug 2", "Aug 3"]
  return (
    <div ref={ref} className="w-full">
      {width > 0 && (
        <svg width={width} height={h} className={cn(mono.className, "block overflow-visible")} role="img" aria-label="Scatter of 2,395 flights by time and furthest gate">
          {[0, 5, 10, 15, 17].map((g) => (
            <g key={g}>
              <line x1={m.l} x2={m.l + iw} y1={sy(g)} y2={sy(g)} stroke={INK.grid} />
              <text x={m.l - 8} y={sy(g) + 3.5} textAnchor="end" {...axisText}>
                {g === 17 ? "fin" : g}
              </text>
            </g>
          ))}
          {days.map((d, i) => (
            <g key={d}>
              <line x1={sx(d)} x2={sx(d)} y1={m.t} y2={m.t + ih} stroke={INK.grid} strokeDasharray="2 4" />
              <text x={sx(d) + 4} y={m.t + ih + 16} {...axisText}>
                {dayName[i]}
              </text>
            </g>
          ))}
          {FLIGHTS.map((f, i) =>
            f[2] ? null : <circle key={i} cx={sx(f[0])} cy={sy(f[1] + jit(i))} r={narrow ? 1.4 : 1.8} fill={INK.sim} opacity={0.45} />,
          )}
          {FLIGHTS.map((f, i) => (f[2] ? <circle key={`f${i}`} cx={sx(f[0])} cy={sy(17)} r={narrow ? 2.6 : 3.2} fill={INK.measured} /> : null))}
          <text x={2} y={10} {...axisText}>
            Furthest gate
          </text>
        </svg>
      )}
      <div className={cn(mono.className, "mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[10px] uppercase tracking-[0.06em]")}>
        <span className="flex items-center gap-1.5" style={{ color: INK.sim }}>
          <span className="inline-block h-2 w-2 rounded-full" style={{ background: INK.sim }} />
          Crashed or stopped
        </span>
        <span className="flex items-center gap-1.5" style={{ color: INK.measured }}>
          <span className="inline-block h-2 w-2 rounded-full" style={{ background: INK.measured }} />
          Finished, 49 of 2,395
        </span>
      </div>
    </div>
  )
}

// Horizontal bars, label on the left. Used for failure reasons and where runs ended.
export function HBars({ rows, highlight }: { rows: { label: string; value: number }[]; highlight?: string[] }) {
  const max = Math.max(...rows.map((r) => r.value))
  return (
    <div className={cn(mono.className, "space-y-1.5 text-[11px]")}>
      {rows.map((r) => {
        const hot = highlight?.includes(r.label)
        return (
          <div key={r.label} className="grid grid-cols-[minmax(0,9.5rem)_1fr_3.2rem] items-center gap-3">
            <span className="truncate text-foreground/70">{r.label}</span>
            <div className="h-3 rounded-sm bg-foreground/[0.06]">
              <div className="h-full rounded-sm" style={{ width: `${(r.value / max) * 100}%`, background: hot ? INK.measured : INK.sim, opacity: hot ? 1 : 0.6 }} />
            </div>
            <span className="text-right tabular-nums text-foreground/70">{r.value.toLocaleString()}</span>
          </div>
        )
      })}
    </div>
  )
}

const FAIL_NAMES: Record<string, string> = {
  collision: "Hit something",
  unspecified: "Stopped, no reason logged",
  no_progress: "No progress for 4.5 s",
  stale_sensor_stream: "Sensor stream went stale",
  overspeed: "Too fast",
  localization_lost: "Lost track of where it was",
  off_track: "Off the course",
  gate_timeout: "Gate timeout",
  localizer_exception: "Localizer crashed",
  inverted: "Upside down",
  simulator_respawn: "Simulator respawned it",
  sim_clock_stalled: "Simulator clock stalled",
}

export function FailureBars() {
  const rows = (data.fails as [string, number][]).map(([k, v]) => ({ label: FAIL_NAMES[k] ?? k, value: v }))
  return <HBars rows={rows} highlight={["Hit something"]} />
}

// Where the 2,346 unfinished flights ended, by gate.
export function DiedByGate() {
  const [ref, width] = useWidth<HTMLDivElement>()
  const died = data.died as number[]
  const h = 200
  const m = { l: 34, r: 6, t: 12, b: 30 }
  const iw = Math.max(10, width - m.l - m.r)
  const ih = h - m.t - m.b
  const max = Math.max(...died)
  const bw = iw / died.length
  return (
    <div ref={ref} className="w-full">
      {width > 0 && (
        <svg width={width} height={h} className={cn(mono.className, "block")} role="img" aria-label="Unfinished flights by the gate they reached">
          {[0, 200, 400, 600].map((v) => (
            <g key={v}>
              <line x1={m.l} x2={m.l + iw} y1={m.t + ih - (v / max) * ih} y2={m.t + ih - (v / max) * ih} stroke={INK.grid} />
              <text x={m.l - 6} y={m.t + ih - (v / max) * ih + 3.5} textAnchor="end" {...axisText}>
                {v}
              </text>
            </g>
          ))}
          {died.map((v, i) => (
            <g key={i}>
              <rect x={m.l + i * bw + bw * 0.15} y={m.t + ih - (v / max) * ih} width={bw * 0.7} height={(v / max) * ih} rx={1.5} fill={i === 5 ? INK.measured : INK.sim} opacity={i === 5 ? 1 : 0.6} />
              {(width > 480 || i % 2 === 0) && (
                <text x={m.l + i * bw + bw / 2} y={h - 14} textAnchor="middle" {...axisText}>
                  {i}
                </text>
              )}
            </g>
          ))}
          <text x={m.l + iw} y={h - 1} textAnchor="end" {...axisText}>
            Gate reached
          </text>
        </svg>
      )}
    </div>
  )
}

type WM = { v: number; rows: number; learned: number; physics: number | null; scope: string }

// Every world-model version from the first proof of concept to the flywheel, with its own test set.
export function WorldModelVersions() {
  const [ref, width] = useWidth<HTMLDivElement>()
  const wm = data.worldModel as WM[]
  const narrow = width < 520
  const h = narrow ? 260 : 300
  const m = { l: 40, r: 12, t: 16, b: 34 }
  const iw = Math.max(10, width - m.l - m.r)
  const ih = h - m.t - m.b
  const sx = (v: number) => m.l + ((v - 0.5) / wm.length) * iw
  const sy = (e: number) => m.t + ih - (e / 1) * ih
  const [hover, setHover] = useState<WM | null>(null)
  return (
    <div ref={ref} className="relative w-full">
      {width > 0 && (
        <svg width={width} height={h} className={cn(mono.className, "block")} role="img" aria-label="World model error at one second for every version">
          {[0, 0.25, 0.5, 0.75, 1].map((e) => (
            <g key={e}>
              <line x1={m.l} x2={m.l + iw} y1={sy(e)} y2={sy(e)} stroke={INK.grid} />
              <text x={m.l - 6} y={sy(e) + 3.5} textAnchor="end" {...axisText}>
                {e.toFixed(2)}
              </text>
            </g>
          ))}
          <line x1={sx(13.5)} x2={sx(13.5)} y1={m.t} y2={m.t + ih} stroke={INK.axis} strokeDasharray="2 4" strokeWidth={0.75} />
          <text x={sx(13.5) + 5} y={m.t + 10} {...axisText}>
            whole course from here
          </text>
          {wm.map((w) => (
            <g key={w.v} onPointerEnter={() => setHover(w)} onPointerLeave={() => setHover(null)}>
              <rect x={sx(w.v) - iw / wm.length / 2} y={m.t} width={iw / wm.length} height={ih} fill="transparent" />
              {w.physics != null && <line x1={sx(w.v)} x2={sx(w.v)} y1={sy(w.physics)} y2={sy(w.learned)} stroke={INK.grid} strokeWidth={2} />}
              {w.physics != null && <circle cx={sx(w.v)} cy={sy(w.physics)} r={3} fill={INK.sim} />}
              <circle cx={sx(w.v)} cy={sy(w.learned)} r={3.4} fill={INK.measured} />
              {(w.v === 1 || w.v % 5 === 0) && (
                <text x={sx(w.v)} y={h - 16} textAnchor="middle" {...axisText}>
                  v{w.v}
                </text>
              )}
            </g>
          ))}
          <text x={2} y={10} {...axisText}>
            Position error after 1.07 s, m
          </text>
        </svg>
      )}
      <div className={cn(mono.className, "mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[10px] uppercase tracking-[0.06em]")}>
        <span className="flex items-center gap-1.5" style={{ color: INK.sim }}>
          <span className="inline-block h-2 w-2 rounded-full" style={{ background: INK.sim }} />
          Measured physics alone
        </span>
        <span className="flex items-center gap-1.5" style={{ color: INK.measured }}>
          <span className="inline-block h-2 w-2 rounded-full" style={{ background: INK.measured }} />
          Physics plus the learned correction
        </span>
        <span className="text-foreground/50">
          {hover ? `v${hover.v} · ${hover.rows.toLocaleString()} training rows · ${hover.learned.toFixed(2)} m` : "Hover a version"}
        </span>
      </div>
    </div>
  )
}

const GROUPS = [
  { name: "Next 3 gates, where", a: 0, b: 9 },
  { name: "Next 3 gates, facing", a: 9, b: 18 },
  { name: "Velocity", a: 18, b: 21 },
  { name: "Attitude", a: 21, b: 27 },
  { name: "Body rates", a: 27, b: 30 },
  { name: "Last command", a: 30, b: 34 },
  { name: "Which gate is next", a: 34, b: 51 },
  { name: "Confidence", a: 51, b: 53 },
]

// How far each of the 53 inputs' first-layer weights moved during one PPO run (gates 0-4 only).
export function WeightShift() {
  const [ref, width] = useWidth<HTMLDivElement>()
  const dw = data.dW as number[]
  const h = 210
  const m = { l: 8, r: 8, t: 14, b: 56 }
  const gap = 6
  const iw = Math.max(10, width - m.l - m.r - gap * (GROUPS.length - 1))
  const bw = iw / dw.length
  const ih = h - m.t - m.b
  const max = Math.max(...dw)
  const xOf = (i: number) => {
    const g = GROUPS.findIndex((G) => i >= G.a && i < G.b)
    return m.l + i * bw + g * gap
  }
  const [hover, setHover] = useState<number | null>(null)
  const name = (i: number) => {
    const g = GROUPS.find((G) => i >= G.a && i < G.b)!
    return g.name === "Which gate is next" ? `Next gate is gate ${i - 34}` : g.name
  }
  return (
    <div ref={ref} className="w-full">
      {width > 0 && (
        <svg width={width} height={h} className={cn(mono.className, "block")} role="img" aria-label="Weight change per input">
          {dw.map((v, i) => {
            const onehot = i >= 34 && i < 51
            const early = onehot && i - 34 <= 4
            return (
              <rect
                key={i}
                x={xOf(i) + bw * 0.12}
                y={m.t + ih - (v / max) * ih}
                width={Math.max(1, bw * 0.76)}
                height={Math.max(1, (v / max) * ih)}
                rx={1}
                fill={early ? INK.measured : onehot ? INK.sim : INK.second}
                opacity={hover === null || hover === i ? 1 : 0.45}
                onPointerEnter={() => setHover(i)}
                onPointerLeave={() => setHover(null)}
              />
            )
          })}
          {GROUPS.map((g, gi) => {
            const x = xOf(g.a)
            const w = (g.b - g.a) * bw
            const short = width < 640
            return (
              <g key={g.name}>
                <line x1={x} x2={x + w} y1={m.t + ih + 6} y2={m.t + ih + 6} stroke={INK.axis} strokeWidth={0.75} />
                <text
                  x={gi === 0 ? x : gi === GROUPS.length - 1 ? x + w : x + w / 2}
                  y={m.t + ih + 18 + (short && gi % 2 ? 12 : 0)}
                  textAnchor={gi === 0 ? "start" : gi === GROUPS.length - 1 ? "end" : "middle"}
                  fontSize={9.5}
                  fill={INK.axis}
                >
                  {short ? g.name.replace("Next 3 gates, ", "Gates ").replace("Which gate is next", "Which gate").replace("Last command", "Last cmd").replace("Confidence", "Conf.") : g.name}
                </text>
              </g>
            )
          })}
        </svg>
      )}
      <div className={cn(mono.className, "mt-1 text-[10px] uppercase tracking-[0.06em] text-foreground/55")}>
        {hover === null ? "Hover or tap a bar to see which input it is" : `${name(hover)} · mean change ${dw[hover].toFixed(4)}`}
      </div>
    </div>
  )
}

// The same hard frame through each detector. Images are the real model outputs.
const VERSIONS = [
  { id: "human", name: "My clicks", note: "ground truth" },
  { id: "v7", name: "GateNet v7", note: "" },
  { id: "v13", name: "GateNet v13", note: "" },
  { id: "crop11", name: "Crop v11", note: "" },
] as const

export function DetectorViewer() {
  const [gi, setGi] = useState(0)
  const [vi, setVi] = useState(1)
  const frame = detectorFrames[gi]
  const v = VERSIONS[vi]
  const score = v.id === "human" ? "4 corners, clicked by hand" : frame[v.id as "v7" | "v13" | "crop11"]
  const all = useMemo(() => detectorFrames.flatMap((f) => VERSIONS.map((V) => `${AIGP_ASSETS}/detector/g${f.gate}_${V.id}.jpg`)), [])
  return (
    <div>
      <div className="relative overflow-hidden rounded-xl bg-black">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`${AIGP_ASSETS}/detector/g${frame.gate}_${v.id}.jpg`} alt={`${v.name} on a hard frame at gate ${frame.gate}`} className="aspect-[529/298] w-full object-cover" />
        <div className={cn(mono.className, "absolute left-2 top-2 rounded-md bg-background/85 px-2 py-1 text-[11px] backdrop-blur")}>
          {v.name} · {score}
        </div>
        <div className="hidden">
          {all.map((s) => (
            // preload the other panels so switching is instant
            // eslint-disable-next-line @next/next/no-img-element
            <img key={s} src={s} alt="" loading="lazy" />
          ))}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {VERSIONS.map((V, i) => (
          <button
            key={V.id}
            type="button"
            onClick={() => setVi(i)}
            className={cn(mono.className, "rounded-full border px-3 py-1 text-[11px] transition-colors", i === vi ? "border-signal text-signal" : "border-foreground/15 text-foreground/70 hover:border-foreground/40")}
          >
            {V.name}
          </button>
        ))}
        <span className="mx-1 hidden h-4 w-px bg-foreground/15 sm:block" />
        {detectorFrames.map((f, i) => (
          <button
            key={f.gate}
            type="button"
            onClick={() => setGi(i)}
            className={cn(mono.className, "rounded-full px-2.5 py-1 text-[11px] transition-colors", i === gi ? "bg-foreground text-background" : "bg-foreground/[0.06] text-foreground/70 hover:bg-foreground/10")}
          >
            G{f.gate}
          </button>
        ))}
      </div>
    </div>
  )
}

// The live loop, drawn as boxes. Numbers are the measured rates and costs.
export function Pipeline() {
  const boxes = [
    { k: "Camera", v: "640 × 360, 30 fps" },
    { k: "GateNet", v: "8 corner heatmaps, 28 ms on GPU, 10 Hz" },
    { k: "Association", v: "every visible gate, one to one" },
    { k: "EKF", v: "IMU at 120 Hz plus gate corners" },
    { k: "Controller", v: "reference line plus PPO residuals" },
    { k: "Drone", v: "body rates and thrust at 30 Hz" },
  ]
  return (
    <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
      {boxes.map((b, i) => (
        <div key={b.k} className="relative rounded-xl border border-foreground/12 bg-card px-3 py-3">
          <div className={cn(mono.className, "text-[10px] uppercase tracking-[0.08em] text-signal")}>{String(i + 1).padStart(2, "0")}</div>
          <div className="mt-1 font-medium">{b.k}</div>
          <div className="mt-1 text-sm leading-snug text-foreground/60">{b.v}</div>
          {i < boxes.length - 1 && <span className="absolute -right-2 top-1/2 z-10 hidden -translate-y-1/2 text-foreground/40 lg:block">→</span>}
        </div>
      ))}
    </div>
  )
}
