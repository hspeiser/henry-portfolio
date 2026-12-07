"use client"

import { useEffect, useRef, useState } from "react"
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react"
import { cn } from "@/lib/utils"
import { Label, mono } from "@/components/notebook"
import { trackEvent } from "@/lib/analytics"
import type { ArmPose, ProgramPart, ProgramStep } from "@/lib/robohacks"

// Steps through a block program one block at a time. The left side is the program, the right side
// is a drawing of what that block makes the robot do, from above and from the side. The arm in the
// side view is solved with two link IK every frame, so it moves the way a real arm would.

const TURN_DEG = 23 // made up for the drawing
const DRIVE_M = 0.522
const CUBE = { x: 0.62, y: 0.26 } // cube position in the start frame, meters, x forward, y left
const SIGNAL = "#ff4a2e"
const INK = "rgba(241,240,236,0.85)"
const FAINT = "rgba(241,240,236,0.18)"
const GRID = "rgba(241,240,236,0.07)"

type View = { heading: number; travel: number; head: number; arm: ArmPose; holding: boolean }

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2)

function mix(a: View, b: View, t: number): View {
  return {
    heading: lerp(a.heading, b.heading, t),
    travel: lerp(a.travel, b.travel, t),
    head: lerp(a.head, b.head, t),
    arm: { x: lerp(a.arm.x, b.arm.x, t), z: lerp(a.arm.z, b.arm.z, t), open: t < 0.6 ? a.arm.open : b.arm.open },
    holding: t < 0.6 ? a.holding : b.holding,
  }
}

const toView = (s: ProgramStep): View => ({ ...s.view, holding: !!s.view.holding })

function Slot({ part }: { part: Exclude<ProgramPart, string> }) {
  const tone = part.tone ?? "value"
  return (
    <span
      className={cn(
        "inline-block rounded-full px-2 py-0.5 leading-tight",
        tone === "value" && "bg-white text-neutral-800",
        tone === "var" && "bg-[#c0397a] text-white",
        tone === "sensor" && "bg-[#2f7fd1] text-white",
      )}
    >
      {part.slot}
    </span>
  )
}

function Block({ step, state, onClick }: { step: ProgramStep; state: "done" | "now" | "later"; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full flex-wrap items-center gap-x-1.5 gap-y-1 rounded-md px-2.5 py-2 text-left text-[12px] font-medium text-white transition-[opacity,box-shadow] sm:text-[13px]",
        state === "later" && "opacity-45 hover:opacity-80",
        state === "now" && "ring-2 ring-white ring-offset-2 ring-offset-card",
      )}
      style={{ background: step.color }}
    >
      {step.parts.map((p, i) => (typeof p === "string" ? <span key={i}>{p}</span> : <Slot key={i} part={p} />))}
    </button>
  )
}

function solveArm(dx: number, dz: number, l1: number, l2: number) {
  const d = Math.min(Math.hypot(dx, dz), l1 + l2 - 1e-4)
  const c2 = (d * d - l1 * l1 - l2 * l2) / (2 * l1 * l2)
  const a2 = Math.acos(Math.max(-1, Math.min(1, c2)))
  const a1 = Math.atan2(dz, dx) + Math.atan2(l2 * Math.sin(a2), l1 + l2 * Math.cos(a2))
  const elbow = { x: l1 * Math.cos(a1), z: l1 * Math.sin(a1) }
  const end = { x: elbow.x + l2 * Math.cos(a1 - a2), z: elbow.z + l2 * Math.sin(a1 - a2) }
  return { elbow, end }
}

function TopView({ v, seen }: { v: View; seen?: "head" | "arm" }) {
  const s = 220
  const cx = 150
  const cy = 176
  const P = (x: number, y: number) => [cx - y * s, cy - x * s] as const
  const th = (v.heading * TURN_DEG * Math.PI) / 180
  const dir = (TURN_DEG * Math.PI) / 180
  const bx = v.travel * DRIVE_M * Math.cos(dir)
  const by = v.travel * DRIVE_M * Math.sin(dir)
  const [ax, ay] = P(bx, by)
  const [kx, ky] = P(CUBE.x, CUBE.y)
  const reach = v.arm.x
  const [gx, gy] = P(bx + reach * Math.cos(th), by + reach * Math.sin(th))
  const rot = -(th * 180) / Math.PI
  const cubeHeld = v.holding
  return (
    <svg viewBox="0 0 300 260" className="h-auto w-full" aria-hidden>
      {Array.from({ length: 9 }, (_, i) => (
        <line key={`v${i}`} x1={i * 37.5} x2={i * 37.5} y1={0} y2={260} stroke={GRID} />
      ))}
      {Array.from({ length: 8 }, (_, i) => (
        <line key={`h${i}`} y1={i * 37.5} y2={i * 37.5} x1={0} x2={300} stroke={GRID} />
      ))}
      {seen === "head" && (
        <path d={`M ${ax} ${ay} L ${ax - 95} ${ay - 230} L ${ax + 95} ${ay - 230} Z`} fill={SIGNAL} opacity={0.12} transform={`rotate(${rot} ${ax} ${ay})`} />
      )}
      {!cubeHeld && <rect x={kx - 6} y={ky - 6} width={12} height={12} fill="#f1f0ec" rx={1.5} />}
      <g transform={`rotate(${rot} ${ax} ${ay})`}>
        <rect x={ax - 24} y={ay} width={48} height={54} rx={5} fill="#262624" stroke={INK} strokeWidth={1} />
        <rect x={ax - 29} y={ay + 16} width={5} height={20} rx={2} fill={INK} />
        <rect x={ax + 24} y={ay + 16} width={5} height={20} rx={2} fill={INK} />
        <rect x={ax - 13} y={ay + 20} width={26} height={11} rx={3} fill="#3a3a37" />
      </g>
      <line x1={ax} y1={ay} x2={gx} y2={gy} stroke={SIGNAL} strokeWidth={4} strokeLinecap="round" />
      {seen === "arm" && <circle cx={gx} cy={gy} r={18} fill={SIGNAL} opacity={0.15} />}
      {cubeHeld && <rect x={gx - 6} y={gy - 6} width={12} height={12} fill="#f1f0ec" rx={1.5} />}
    </svg>
  )
}

function SideView({ v, seen }: { v: View; seen?: "head" | "arm" }) {
  const s = 420
  const bx0 = 140
  const floor = 236
  const X = (x: number) => bx0 + x * s
  const Z = (z: number) => floor - z * s
  const baseZ = 0.12
  const L = 0.15
  const { elbow, end } = solveArm(v.arm.x, v.arm.z - baseZ, L, L)
  const ex = X(elbow.x)
  const ez = Z(baseZ + elbow.z)
  const gx = X(end.x)
  const gz = Z(baseZ + end.z)

  // forward distance from the arm base to the cube along the current heading
  const th = (v.heading * TURN_DEG * Math.PI) / 180
  const dir = (TURN_DEG * Math.PI) / 180
  const rx = CUBE.x - v.travel * DRIVE_M * Math.cos(dir)
  const ry = CUBE.y - v.travel * DRIVE_M * Math.sin(dir)
  const fwd = rx * Math.cos(th) + ry * Math.sin(th)
  const side = Math.abs(-rx * Math.sin(th) + ry * Math.cos(th))
  const offPanel = fwd > 0.31
  const cubeX = X(Math.min(fwd, 0.31))
  const jaw = v.arm.open ? 7 : 3.5
  const headTilt = v.head

  return (
    <svg viewBox="0 0 300 260" className="h-auto w-full" aria-hidden>
      <line x1={0} x2={300} y1={floor} y2={floor} stroke={FAINT} strokeWidth={1.5} />
      {Array.from({ length: 12 }, (_, i) => (
        <line key={i} x1={i * 28} x2={i * 28 - 10} y1={floor} y2={floor + 10} stroke={GRID} />
      ))}
      {/* body */}
      <rect x={X(-0.24)} y={Z(0.2)} width={0.24 * s} height={0.17 * s} rx={6} fill="#262624" stroke={INK} strokeWidth={1} />
      <circle cx={X(-0.07)} cy={Z(0.035)} r={0.035 * s} fill="#3a3a37" stroke={INK} strokeWidth={1} />
      {/* head on a mast */}
      <line x1={X(-0.12)} y1={Z(0.2)} x2={X(-0.1)} y2={Z(0.3)} stroke={INK} strokeWidth={3} />
      <g transform={`rotate(${-headTilt} ${X(-0.1)} ${Z(0.3)})`}>
        <rect x={X(-0.15)} y={Z(0.335)} width={0.1 * s} height={0.045 * s} rx={4} fill="#262624" stroke={INK} strokeWidth={1} />
        <circle cx={X(-0.055)} cy={Z(0.312)} r={3} fill={seen === "head" ? SIGNAL : INK} />
        {seen === "head" && (
          <path d={`M ${X(-0.055)} ${Z(0.312)} L ${X(0.4)} ${Z(0.27)} L ${X(0.4)} ${Z(0.08)} Z`} fill={SIGNAL} opacity={0.1} />
        )}
      </g>
      {/* cube */}
      {!v.holding && (
        <g opacity={offPanel || side > 0.08 ? 0.35 : 1}>
          <rect x={cubeX - 10} y={floor - 20} width={20} height={20} rx={2} fill="#f1f0ec" />
          <rect x={cubeX - 5} y={floor - 15} width={10} height={10} fill="#0c0c0b" />
          {offPanel && (
            <text x={294} y={floor - 28} fontSize={10} textAnchor="end" fill={INK} className={mono.className}>
              farther →
            </text>
          )}
        </g>
      )}
      {/* arm */}
      <rect x={X(-0.01)} y={Z(baseZ) - 8} width={14} height={16} rx={2} fill="#3a3a37" stroke={INK} strokeWidth={1} />
      <line x1={X(0)} y1={Z(baseZ)} x2={ex} y2={ez} stroke="#e9e7e1" strokeWidth={7} strokeLinecap="round" />
      <line x1={ex} y1={ez} x2={gx} y2={gz} stroke="#1f1f1d" strokeWidth={6} strokeLinecap="round" />
      <line x1={ex} y1={ez} x2={gx} y2={gz} stroke={INK} strokeWidth={1} strokeLinecap="round" />
      <circle cx={ex} cy={ez} r={4} fill={INK} />
      <g>
        <rect x={gx - 8} y={gz - 6} width={16} height={9} rx={2} fill="#4a8df0" />
        {seen === "arm" && <path d={`M ${gx} ${gz} L ${gx - 22} ${gz + 40} L ${gx + 22} ${gz + 40} Z`} fill={SIGNAL} opacity={0.15} />}
        <line x1={gx - jaw} y1={gz + 3} x2={gx - jaw} y2={gz + 15} stroke="#4a8df0" strokeWidth={3} />
        <line x1={gx + jaw} y1={gz + 3} x2={gx + jaw} y2={gz + 15} stroke="#4a8df0" strokeWidth={3} />
        {v.holding && (
          <>
            <rect x={gx - 9} y={gz + 4} width={18} height={18} rx={2} fill="#f1f0ec" />
            <rect x={gx - 4.5} y={gz + 8.5} width={9} height={9} fill="#0c0c0b" />
          </>
        )}
      </g>
    </svg>
  )
}

export default function ProgramWalkthrough({ steps, slug }: { steps: ProgramStep[]; slug: string }) {
  const [i, setI] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [view, setView] = useState<View>(() => toView(steps[0]))
  const viewRef = useRef(view)
  const touched = useRef(false)
  const panelRef = useRef<HTMLDivElement>(null)
  viewRef.current = view

  // animate the drawing from wherever it is to the selected step
  useEffect(() => {
    const from = viewRef.current
    const to = toView(steps[i])
    const t0 = performance.now()
    const dur = 750
    let raf = 0
    const tick = (now: number) => {
      const t = Math.min(1, (now - t0) / dur)
      setView(mix(from, to, ease(t)))
      if (t < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [i, steps])

  useEffect(() => {
    if (!playing) return
    const id = setTimeout(() => {
      if (i >= steps.length - 1) setPlaying(false)
      else setI(i + 1)
    }, 2200)
    return () => clearTimeout(id)
  }, [playing, i, steps.length])

  const go = (n: number) => {
    if (!touched.current) {
      touched.current = true
      trackEvent.modelView(slug, "program-walkthrough")
    }
    setI(Math.max(0, Math.min(steps.length - 1, n)))
  }

  // On a phone the drawing sits above the list, so picking a block from the list brings it back into view
  const pick = (n: number) => {
    go(n)
    const el = panelRef.current
    if (el && window.innerWidth < 768 && el.getBoundingClientRect().top < 0) {
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 72, behavior: "smooth" })
    }
  }

  const step = steps[i]
  const loopAt = steps.findIndex((s) => s.depth === 1)

  const blockList = (
    <div className="space-y-1.5">
      {steps.slice(0, loopAt).map((s, k) => (
        <Block key={s.id} step={s} state={k < i ? "done" : k === i ? "now" : "later"} onClick={() => pick(k)} />
      ))}
      <div className="flex">
        <div className="w-3 shrink-0 rounded-l-md sm:w-4" style={{ background: steps[loopAt - 1]?.color }} />
        <div className="min-w-0 flex-1 space-y-1.5 py-1.5 pl-1.5">
          {steps.slice(loopAt).map((s, k) => {
            const n = k + loopAt
            return <Block key={s.id} step={s} state={n < i ? "done" : n === i ? "now" : "later"} onClick={() => pick(n)} />
          })}
        </div>
      </div>
    </div>
  )

  return (
    <div className="rounded-2xl bg-card p-4 md:p-6">
      <div className="grid gap-6 md:grid-cols-[5fr_7fr] md:gap-8">
        <div className="order-2 md:order-1">
          <Label>The program</Label>
          <div className="mt-3">{blockList}</div>
        </div>

        <div className="order-1 md:order-2">
          <div ref={panelRef} className="md:sticky md:top-20">
            <div className="flex items-center justify-between gap-3">
              <Label>
                Block {String(i + 1).padStart(2, "0")} of {String(steps.length).padStart(2, "0")}
              </Label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => go(i - 1)}
                  disabled={i === 0}
                  aria-label="Previous block"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-muted transition-colors hover:text-signal disabled:opacity-30"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!playing && i >= steps.length - 1) go(0)
                    else go(i)
                    setPlaying((p) => !p)
                  }}
                  aria-label={playing ? "Pause" : "Play through the program"}
                  className="flex h-9 items-center gap-1.5 rounded-full bg-muted px-3 text-[12px] transition-colors hover:text-signal"
                >
                  {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  <span className={cn(mono.className, "uppercase tracking-[0.08em]")}>{playing ? "Pause" : "Run"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => go(i + 1)}
                  disabled={i === steps.length - 1}
                  aria-label="Next block"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-muted transition-colors hover:text-signal disabled:opacity-30"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2 sm:gap-3">
              <div className="rounded-xl bg-background/60 p-2">
                <Label className="text-[10px]">From above</Label>
                <TopView v={view} seen={step.view.seen} />
              </div>
              <div className="rounded-xl bg-background/60 p-2">
                <Label className="text-[10px]">From the side</Label>
                <SideView v={view} seen={step.view.seen} />
              </div>
            </div>

            <div className="mt-4 min-h-[128px]">
              <Block step={step} state="done" onClick={() => {}} />
              <p className="mt-3 text-base leading-relaxed text-foreground/80">{step.body}</p>
              <p className={cn(mono.className, "mt-2 break-words text-[11px] leading-relaxed text-signal")}>{step.sends}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
