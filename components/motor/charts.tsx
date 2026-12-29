"use client"

import { useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"
import { mono } from "@/components/notebook"

// Small hand rolled SVG charts so every figure on the motor page shares one look.
// Measured data is always the signal colour, simulation is always pale grey.

export const INK = {
  measured: "#ff4a2e",
  sim: "#a3a19b",
  second: "#5b9dff",
  third: "#e8c14a",
  grid: "rgba(241,240,236,0.09)",
  axis: "rgba(241,240,236,0.45)",
}

export type Series = {
  name: string
  color: string
  points: [number, number][]
  dashed?: boolean
  dots?: boolean
  line?: boolean
  width?: number
  labelAt?: "end" | "start" | "none"
}

function niceTicks(min: number, max: number, count: number) {
  const span = max - min || 1
  const raw = span / count
  const mag = Math.pow(10, Math.floor(Math.log10(raw)))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= count + 0.5) ?? raw
  const ticks: number[] = []
  for (let v = Math.ceil(min / step - 1e-9) * step; v <= max + step * 1e-6; v += step) ticks.push(+v.toFixed(10))
  return ticks
}

// The wrapper needs contain:inline-size, or the fixed width svg stops its grid column from shrinking on rotate or resize.
export function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, width] as const
}

export function LineChart({
  series,
  xLabel,
  yLabel,
  xDomain,
  yDomain,
  height = 300,
  xFormat = (v: number) => String(v),
  yFormat = (v: number) => String(v),
  bands,
  marks,
  legend = false,
}: {
  series: Series[]
  xLabel: string
  yLabel: string
  xDomain?: [number, number]
  yDomain?: [number, number]
  height?: number
  xFormat?: (v: number) => string
  yFormat?: (v: number) => string
  bands?: { y0: number; y1: number; color: string; label?: string }[]
  marks?: { x: number; label: string }[]
  legend?: boolean // put the series names in a row under the chart, for lines that all end in the same spot
}) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const narrow = width < 520
  const keyBelow = narrow || legend
  const h = narrow ? Math.min(height, 250) : height
  const m = { l: narrow ? 40 : 50, r: narrow ? 14 : legend && !bands?.some((b) => b.label) ? 20 : 90, t: 30, b: 38 }
  const all = series.flatMap((s) => s.points)
  const xs = all.map((p) => p[0])
  const ys = all.map((p) => p[1])
  const [x0, x1] = xDomain ?? [Math.min(...xs), Math.max(...xs)]
  const [y0, y1] = yDomain ?? [Math.min(0, ...ys), Math.max(...ys) * 1.06]
  const iw = Math.max(10, width - m.l - m.r)
  const ih = h - m.t - m.b
  const sx = (v: number) => m.l + ((v - x0) / (x1 - x0)) * iw
  const sy = (v: number) => m.t + ih - ((v - y0) / (y1 - y0)) * ih
  const xt = niceTicks(x0, x1, narrow ? 4 : 7)
  const yt = niceTicks(y0, y1, 5)

  return (
    <div ref={ref} className="w-full [contain:inline-size]">
      {width > 0 && (
        <svg width={width} height={h} className={cn(mono.className, "block overflow-visible")} role="img">
          {bands?.map((b, i) => (
            <g key={i}>
              <rect x={m.l} y={sy(b.y1)} width={iw} height={Math.max(1, sy(b.y0) - sy(b.y1))} fill={b.color} opacity={0.16} />
              {b.label && !narrow && (
                <text x={m.l + iw + 8} y={(sy(b.y0) + sy(b.y1)) / 2 + 3.5} fontSize={10.5} fill={b.color}>
                  {b.label}
                </text>
              )}
            </g>
          ))}
          {yt.map((t) => (
            <g key={t}>
              <line x1={m.l} x2={m.l + iw} y1={sy(t)} y2={sy(t)} stroke={INK.grid} />
              <text x={m.l - 8} y={sy(t) + 3.5} fontSize={10} textAnchor="end" fill={INK.axis}>
                {yFormat(t)}
              </text>
            </g>
          ))}
          {xt.map((t) => (
            <text key={t} x={sx(t)} y={m.t + ih + 16} fontSize={10} textAnchor="middle" fill={INK.axis}>
              {xFormat(t)}
            </text>
          ))}
          <line x1={m.l} x2={m.l + iw} y1={m.t + ih} y2={m.t + ih} stroke={INK.axis} strokeWidth={0.75} />
          <text x={m.l + iw} y={h - 4} fontSize={10} textAnchor="end" fill={INK.axis}>
            {xLabel}
          </text>
          <text x={2} y={11} fontSize={10} fill={INK.axis}>
            {yLabel}
          </text>
          {marks?.map((mk) => (
            <g key={mk.label}>
              <line x1={sx(mk.x)} x2={sx(mk.x)} y1={m.t} y2={m.t + ih} stroke={INK.axis} strokeDasharray="2 4" strokeWidth={0.75} />
              <text x={sx(mk.x) + 5} y={m.t + 10} fontSize={10} fill={INK.axis}>
                {mk.label}
              </text>
            </g>
          ))}
          {series.map((s) => {
            const d = s.points.map((p, i) => `${i ? "L" : "M"}${sx(p[0]).toFixed(1)},${sy(p[1]).toFixed(1)}`).join("")
            const end = s.points[s.points.length - 1]
            return (
              <g key={s.name}>
                {s.line !== false && (
                  <path
                    d={d}
                    fill="none"
                    stroke={s.color}
                    strokeWidth={s.width ?? 2}
                    strokeDasharray={s.dashed ? "5 5" : undefined}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                )}
                {s.dots &&
                  s.points.map((p, i) => (
                    <circle key={i} cx={sx(p[0])} cy={sy(p[1])} r={3.2} fill={s.color} stroke="#0c0c0b" strokeWidth={1.5} />
                  ))}
                {!keyBelow && s.labelAt !== "none" && end && (
                  <text x={sx(end[0]) + 8} y={sy(end[1]) + 3.5} fontSize={10.5} fill={s.color}>
                    {s.name}
                  </text>
                )}
              </g>
            )
          })}
        </svg>
      )}
      {keyBelow && (
        <div className={cn(mono.className, "mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[10px] uppercase tracking-[0.06em]")}>
          {series
            .filter((s) => s.labelAt !== "none")
            .map((s) => (
              <span key={s.name} className="flex items-center gap-1.5" style={{ color: s.color }}>
                <span className="inline-block h-[2px] w-4" style={{ background: s.color }} />
                {s.name}
              </span>
            ))}
          {bands
            ?.filter((b) => b.label)
            .map((b) => (
              <span key={b.label} className="flex items-center gap-1.5" style={{ color: b.color }}>
                <span className="inline-block h-2 w-4 opacity-40" style={{ background: b.color }} />
                {b.label}
              </span>
            ))}
        </div>
      )}
    </div>
  )
}

export function BarChart({
  bars,
  yLabel,
  height = 220,
  highlight,
}: {
  bars: { label: string; value: number; note?: string }[]
  yLabel: string
  height?: number
  highlight?: string[]
}) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const m = { l: 44, r: 10, t: 30, b: 40 }
  const max = Math.max(...bars.map((b) => b.value)) * 1.15
  const iw = Math.max(10, width - m.l - m.r)
  const ih = height - m.t - m.b
  const bw = iw / bars.length
  const sy = (v: number) => m.t + ih - (v / max) * ih
  return (
    <div ref={ref} className="w-full [contain:inline-size]">
      {width > 0 && (
        <svg width={width} height={height} className={cn(mono.className, "block overflow-visible")} role="img">
          {niceTicks(0, max, 4).map((t) => (
            <g key={t}>
              <line x1={m.l} x2={m.l + iw} y1={sy(t)} y2={sy(t)} stroke={INK.grid} />
              <text x={m.l - 8} y={sy(t) + 3.5} fontSize={10} textAnchor="end" fill={INK.axis}>
                {t}
              </text>
            </g>
          ))}
          <text x={2} y={11} fontSize={10} fill={INK.axis}>
            {yLabel}
          </text>
          {bars.map((b, i) => {
            const hot = highlight?.includes(b.label)
            return (
              <g key={b.label}>
                <rect
                  x={m.l + i * bw + bw * 0.18}
                  y={sy(b.value)}
                  width={bw * 0.64}
                  height={m.t + ih - sy(b.value)}
                  fill={hot ? INK.measured : INK.sim}
                  opacity={hot ? 1 : 0.55}
                  rx={2}
                />
                <text x={m.l + i * bw + bw / 2} y={sy(b.value) - 5} fontSize={10} textAnchor="middle" fill={hot ? INK.measured : INK.axis}>
                  {b.value}
                </text>
                <text x={m.l + i * bw + bw / 2} y={m.t + ih + 15} fontSize={10} textAnchor="middle" fill={INK.axis}>
                  {b.label}
                </text>
                {b.note && (
                  <text x={m.l + i * bw + bw / 2} y={m.t + ih + 28} fontSize={9} textAnchor="middle" fill={INK.axis} opacity={0.7}>
                    {b.note}
                  </text>
                )}
              </g>
            )
          })}
        </svg>
      )}
    </div>
  )
}
