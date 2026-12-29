"use client"

import { useEffect, useRef, useState } from "react"
import study from "@/lib/motor-shapes.json"
import { cn } from "@/lib/utils"
import { mono } from "@/components/notebook"
import { INK, LineChart, useWidth } from "@/components/motor/charts"

// Every tooth shape that was solved, in the order it was run. The first is the original design, the last is the one that got cut.
const SHAPES = study.shapes
const LAST = SHAPES.length - 1
const STEEL = "#1f8f86"
const BORE = 19.65

// One slot, plus its two neighbours so the teeth on either side are whole.
function Steel({ d }: { d: string }) {
  const s = BORE * Math.sin(Math.PI / 12)
  const c = -BORE * Math.cos(Math.PI / 12)
  const path = `${d}L${s} ${c}A${BORE} ${BORE} 0 0 0 ${-s} ${c}Z`
  return (
    <>
      {[-30, 0, 30].map((a) => (
        <path key={a} d={path} transform={`rotate(${a})`} fill={STEEL} stroke={STEEL} strokeWidth={0.04} />
      ))}
    </>
  )
}

export default function SlotExplorer() {
  const [active, setActive] = useState(LAST)
  const [seen, setSeen] = useState(LAST) // how many dots are drawn while it plays
  const [playing, setPlaying] = useState(false)
  const timer = useRef<ReturnType<typeof setInterval> | null>(null)
  const [plotRef, width] = useWidth<HTMLDivElement>()

  const stop = () => {
    if (timer.current) clearInterval(timer.current)
    timer.current = null
    setPlaying(false)
    setSeen(LAST)
  }

  const play = () => {
    stop()
    let i = 0
    setPlaying(true)
    setActive(0)
    setSeen(0)
    timer.current = setInterval(() => {
      i += 1
      setActive(i)
      setSeen(i)
      if (i >= LAST) stop()
    }, 90)
  }

  useEffect(
    () => () => {
      if (timer.current) clearInterval(timer.current)
    },
    [],
  )

  const pick = (i: number) => {
    stop()
    setActive(i)
  }

  const s = SHAPES[active]
  const h = width < 460 ? 280 : 380
  const m = { l: 38, r: 16, t: 30, b: 42 }
  const sx = (v: number) => m.l + ((v - 15) / 10.5) * Math.max(10, width - m.l - m.r)
  const sy = (v: number) => h - m.b - ((v + 1) / 15) * (h - m.t - m.b)

  const nearest = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const px = e.clientX - r.left
    const py = e.clientY - r.top
    let best = 0
    let bd = Infinity
    SHAPES.forEach((p, i) => {
      const d = (sx(p.turns) - px) ** 2 + (sy(p.gain) - py) ** 2
      if (d < bd) {
        bd = d
        best = i
      }
    })
    if (bd < 60 ** 2) pick(best)
  }

  const name = active === 0 ? "Original design" : active === LAST ? "Final design" : `Shape ${active + 1} of ${SHAPES.length}`

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-8 md:grid-cols-2 md:gap-10">
      <div>
        <svg viewBox="-9 -33 18 14.6" className="w-full" role="img" aria-label={`One slot of the ${name.toLowerCase()} with ${Math.round(s.turns)} turns of wire on each tooth`}>
          <Steel d={s.d} />
          {active !== 0 && <path d={SHAPES[0].d} fill="none" stroke="#f1f0ec" strokeWidth={0.1} strokeDasharray="0.4 0.3" opacity={0.7} />}
          {[1, -1].map((side) =>
            s.w.map(([x, y], i) => <circle key={`${side}${i}`} cx={side * x} cy={y} r={0.385} fill="#d9843a" stroke="#0c0c0b" strokeWidth={0.06} />),
          )}
        </svg>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-foreground/75 sm:text-sm">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#d9843a]" />
            Copper wire
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: STEEL }} />
            Stator plate
          </span>
          <span className={cn("flex items-center gap-1.5 transition-opacity", active === 0 && "opacity-0")}>
            <svg width={20} height={4} aria-hidden>
              <line x1={0} x2={20} y1={2} y2={2} stroke="#f1f0ec" strokeWidth={2} strokeDasharray="5 2.5" />
            </svg>
            Original design
          </span>
        </div>
        <div className="mt-4 flex items-end justify-between gap-4">
          <div>
            <div className="text-sm text-foreground/60">{name}</div>
            <div className="mt-0.5 text-3xl font-semibold tabular-nums tracking-[-0.03em] md:text-4xl">{Math.round(s.turns)} turns</div>
          </div>
          <div className="text-right text-sm tabular-nums leading-relaxed text-foreground/70">
            {s.tooth.toFixed(1)} mm teeth
            <br />
            {s.back.toFixed(1)} mm back
          </div>
        </div>
      </div>

      <div>
        <div ref={plotRef} className="w-full [contain:inline-size]">
          {width > 0 && (
            <svg
              width={width}
              height={h}
              className={cn(mono.className, "block cursor-crosshair touch-pan-y rounded outline-none focus-visible:ring-1 focus-visible:ring-foreground/40")}
              role="slider"
              tabIndex={0}
              aria-label="Tooth shape"
              aria-valuemin={1}
              aria-valuemax={SHAPES.length}
              aria-valuenow={active + 1}
              aria-valuetext={`${name}, ${Math.round(s.turns)} turns, ${s.gain.toFixed(0)} percent more torque than the original design`}
              onPointerDown={nearest}
              onPointerMove={nearest}
              onKeyDown={(e) => {
                const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]
                if (!step) return
                e.preventDefault()
                pick(Math.min(LAST, Math.max(0, active + step)))
              }}
            >
              <text x={0} y={11} fontSize={10.5} fill={INK.axis}>
                Torque for the same heat
              </text>
              {[0, 4, 8, 12].map((v) => (
                <g key={v}>
                  <line x1={m.l} x2={width - m.r} y1={sy(v)} y2={sy(v)} stroke={INK.grid} />
                  <text x={m.l - 8} y={sy(v) + 3.5} fontSize={10} textAnchor="end" fill={INK.axis}>
                    {v ? `+${v}%` : "0"}
                  </text>
                </g>
              ))}
              {[16, 18, 20, 22, 24].map((v) => (
                <text key={v} x={sx(v)} y={h - m.b + 18} fontSize={10} textAnchor="middle" fill={INK.axis}>
                  {v}
                </text>
              ))}
              <text x={width - m.r} y={h - 4} fontSize={10.5} textAnchor="end" fill={INK.axis}>
                Turns that fit by hand
              </text>
              {SHAPES.map((p, i) => {
                if (i > seen) return null
                const end = i === 0 || i === LAST
                return <circle key={i} cx={sx(p.turns)} cy={sy(p.gain)} r={end ? 5.5 : 4} fill={i === LAST ? INK.measured : end ? "#f1f0ec" : STEEL} />
              })}
              <circle cx={sx(s.turns)} cy={sy(s.gain)} r={9} fill="none" stroke="#f1f0ec" strokeWidth={1.5} />
              <text x={sx(SHAPES[0].turns) + 14} y={sy(0) + 4} fontSize={11} fill="#f1f0ec">
                Original design
              </text>
              {seen === LAST && (
                <text x={sx(SHAPES[LAST].turns)} y={sy(SHAPES[LAST].gain) - 15} fontSize={11} textAnchor="middle" fill={INK.measured}>
                  Final design
                </text>
              )}
            </svg>
          )}
        </div>
        <button
          type="button"
          onClick={playing ? stop : play}
          className="mt-4 rounded-full border border-foreground/25 px-4 py-2 text-sm text-foreground/80 transition-colors hover:border-signal hover:text-signal"
        >
          {playing ? "Stop" : `Play all ${SHAPES.length} permutations`}
        </button>
      </div>
    </div>
  )
}

// The inside corner under a tooth tip, before and after the fillet, with the cogging torque each one gives.
export function CornerFillet() {
  const step = 360 / 84 / 12
  const line = (v: number[]) => [...v, v[0]].map((y, i) => [i * step, y] as [number, number])
  const corners = [
    { label: "Sharp corner", d: study.sharp, color: INK.sim },
    { label: "0.5 mm fillet", d: study.round, color: INK.measured },
  ]
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-8 md:grid-cols-2 md:gap-10">
      <div className="grid grid-cols-2 gap-4">
        {corners.map((c) => (
          <div key={c.label}>
            <svg viewBox="-6.4 -31.9 5.2 5.2" className="w-full rounded-lg" role="img" aria-label={c.label}>
              <Steel d={c.d} />
            </svg>
            <div className="mt-2 flex items-center gap-2 text-sm text-foreground/80">
              <span className="h-2 w-2 rounded-full" style={{ background: c.color }} />
              {c.label}
            </div>
          </div>
        ))}
      </div>
      <LineChart
        height={260}
        xLabel="rotor angle, degrees"
        yLabel="simulated cogging, mN·m"
        xDomain={[0, 360 / 84]}
        yDomain={[-12, 12]}
        legend
        series={[
          { name: "Sharp corner", color: INK.sim, points: line(study.cogSharp) },
          { name: "0.5 mm fillet", color: INK.measured, points: line(study.cogRound) },
        ]}
      />
    </div>
  )
}
