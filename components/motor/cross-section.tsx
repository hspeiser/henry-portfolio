"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { Pause, Play } from "lucide-react"
import { cn } from "@/lib/utils"
import { mono } from "@/components/notebook"
import { MOTOR_ASSETS } from "@/lib/motor"
import { PosterCover, useVideoReady, watchVideoTime } from "@/components/video-poster"

// Left: the motor face rendered from the CAD model. Right: the FEMM field solved at the same rotor
// position. The video is the clock, so they can never drift apart.

const POLE_PAIRS = 7
const POLE_PITCH = 360 / 14
const WINDING = "ACcbBAacCBba" // one letter per tooth, lower case is wound the other way
const PHASE_COLOR: Record<string, string> = { A: "#ff4a2e", B: "#5b9dff", C: "#e8c14a" }
const PHASE_SHIFT: Record<string, number> = { A: 0, B: -120, C: 120 }
// Rotor angle of the first simulated frame, in this drawing's convention.
const SIM_START = 10.7146
// The simulation was rendered on its own near black, which shows as a box against the page. Keep only the
// motor, from the stator bore (19.65 mm) to the rim (41 mm) of a frame that is 43 mm from centre to edge.
const FIELD_MASK = "radial-gradient(circle closest-side, transparent 45.2%, #000 45.6%, #000 95.6%, transparent 96%)"
// The CAD model sits this far round from the drawing's zero, in degrees.
const FACE_TURN = 3.143
const rad = (d: number) => (d * Math.PI) / 180

// Find the current angle that makes the most torque for this drawing's conventions.
function bestOffset() {
  let best = { mean: -Infinity, offset: 0 }
  for (let offset = 0; offset < 360; offset += 5) {
    let sum = 0
    for (let theta = 0; theta < 360 / POLE_PAIRS; theta += 2) {
      for (let k = 0; k < 12; k++) {
        const letter = WINDING[k]
        const sign = letter === letter.toUpperCase() ? 1 : -1
        // a north magnet is centred half a pole pitch ahead of the rotor angle
        const el = POLE_PAIRS * (theta + POLE_PITCH / 2 - 30 * k)
        const dFlux = Math.sin(rad(el)) // slope of magnet flux through tooth k as the rotor turns
        const current = sign * Math.sin(rad(POLE_PAIRS * theta + PHASE_SHIFT[letter.toUpperCase()] + offset))
        sum += current * dFlux
      }
    }
    if (sum > best.mean) best = { mean: sum, offset }
  }
  return best.offset
}

// The same spot on the rotor in both pictures.
function RotorDot({ angle }: { angle: number }) {
  return (
    <svg viewBox="-44 -44 88 88" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
      <g transform={`rotate(${-angle})`}>
        <circle cx={39.4} cy={0} r={0.9} fill="#f1f0ec" stroke="#0c0c0b" strokeWidth={0.25} />
      </g>
    </svg>
  )
}

export default function HowItWorks() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const ready = useVideoReady(videoRef)
  const [angle, setAngle] = useState(SIM_START)
  const [playing, setPlaying] = useState(false)
  const offset = useMemo(bestOffset, [])
  const turns = useRef(0) // how many pole pitches the loop has already covered
  const lastT = useRef(0)

  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && !reduce) v.play().catch(() => {})
        else v.pause()
      },
      { threshold: 0.3 },
    )
    io.observe(v)
    const stopWatching = watchVideoTime(v, () => {
      if (v.duration) {
        const t = v.currentTime
        if (t < lastT.current - v.duration / 2) turns.current = (turns.current + 1) % 14 // the loop wrapped
        lastT.current = t
        setAngle(SIM_START + POLE_PITCH * (turns.current + t / v.duration))
      }
    })
    return () => {
      io.disconnect()
      stopWatching()
    }
  }, [])

  const scrub = (deg: number) => {
    const v = videoRef.current
    if (!v || !v.duration) return
    v.pause()
    const rel = (((deg - SIM_START) % 360) + 360) % 360
    turns.current = Math.floor(rel / POLE_PITCH)
    const t = ((rel % POLE_PITCH) / POLE_PITCH) * v.duration
    lastT.current = t
    v.currentTime = Math.min(v.duration - 0.02, t)
  }

  const shown = ((angle % 360) + 360) % 360

  return (
    <figure>
      <div className="grid gap-4 sm:grid-cols-2 md:gap-8">
        <div>
          <h3 className="mb-3 text-base font-medium tracking-[-0.01em] md:text-lg">Motor with the cover off</h3>
          <div className="relative aspect-square">
            <div className="absolute inset-0 overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`${MOTOR_ASSETS}/face-rotor.webp`}
                alt=""
                loading="lazy"
                className="absolute inset-0 h-full w-full"
                style={{ transform: `rotate(${-(angle - FACE_TURN)}deg)` }}
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`${MOTOR_ASSETS}/face-stator.webp`}
                alt="The motor from the front with its cover off, magnets around the outside and twelve copper coils inside"
                loading="lazy"
                className="absolute inset-0 h-full w-full"
              />
            </div>
            <RotorDot angle={angle} />
          </div>
          <div className={cn(mono.className, "mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[10px] uppercase tracking-[0.06em] text-foreground/60 sm:text-[11px]")}>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm bg-[#ff3b1f]" />
              <span className="h-2 w-2 rounded-sm bg-[#2f6bff]" />
              Magnets, north and south
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm bg-[#e29545]" />
              Coils
            </span>
          </div>
        </div>

        <div>
          <h3 className="mb-3 text-base font-medium tracking-[-0.01em] md:text-lg">Simulated field</h3>
          <div className="relative aspect-square">
            {/* the simulation frame is 86 mm across and the motor picture is 88 mm, so inset it to match */}
            <div className="absolute inset-[1.136%]" style={{ maskImage: FIELD_MASK, WebkitMaskImage: FIELD_MASK }}>
              <video
                ref={videoRef}
                src={`${MOTOR_ASSETS}/sim/field.mp4`}
                poster={`${MOTOR_ASSETS}/sim/field.jpg`}
                muted
                loop
                playsInline
                preload="none"
                className="h-full w-full"
                aria-label="Simulated magnetic field at the same rotor position"
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
              />
              <PosterCover src={`${MOTOR_ASSETS}/sim/field.jpg`} ready={ready} />
            </div>
            <RotorDot angle={angle} />
          </div>
          <div className="mt-3">
            <div
              className="h-2 w-full rounded-full"
              style={{ background: "linear-gradient(90deg, #0c0c0b 0%, #16324f 22%, #1f8f86 50%, #ff4a2e 74%, #ffe7c2 100%)" }}
            />
            <div className={cn(mono.className, "mt-1 flex justify-between text-[10px] uppercase tracking-[0.06em] text-foreground/60 sm:text-[11px]")}>
              <span>Weak, 0 T</span>
              <span>Flux density</span>
              <span>Strong, 2 T</span>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 grid items-center gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:gap-8">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => (playing ? videoRef.current?.pause() : videoRef.current?.play())}
            aria-label={playing ? "Pause" : "Play"}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-foreground/25 transition-colors hover:border-signal hover:text-signal"
          >
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>
          <input
            type="range"
            min={0}
            max={360}
            step={0.25}
            value={shown}
            onChange={(e) => scrub(parseFloat(e.target.value))}
            aria-label="Rotor angle"
            className="h-1 w-full cursor-pointer appearance-none rounded-full bg-foreground/15 accent-[#ff4a2e]"
          />
          <span className={cn(mono.className, "w-12 shrink-0 text-right text-[11px] tabular-nums text-foreground/60")}>{shown.toFixed(0)}°</span>
        </div>
        <PhasePlot electrical={POLE_PAIRS * angle + offset} />
      </div>

      <figcaption className="mt-5 max-w-3xl text-sm leading-relaxed text-foreground/70">
        Both views show the motor at the same moment, and the white dot is the same spot on the rotor in each. The thin lines on the field are
        the magnetic field, and orange means the steel is close to saturating. This is at 6.5 amps and about 1.07 N·m. Drag the slider to turn
        the rotor by hand.
      </figcaption>
    </figure>
  )
}

// The three phase currents over one electrical cycle, with a cursor at the rotor's position.
function PhasePlot({ electrical }: { electrical: number }) {
  const W = 300
  const H = 96
  const pad = { l: 22, r: 12, t: 8, b: 16 }
  const pw = W - pad.l - pad.r
  const ph = H - pad.t - pad.b
  const x = (deg: number) => pad.l + (deg / 360) * pw
  const y = (v: number) => pad.t + ph / 2 - (v * ph) / 2
  const e = ((electrical % 360) + 360) % 360
  const paths = useMemo(
    () =>
      Object.fromEntries(
        ["A", "B", "C"].map((p) => {
          let d = ""
          for (let deg = 0; deg <= 360; deg += 4) d += `${deg ? "L" : "M"}${x(deg).toFixed(1)} ${y(Math.sin(rad(deg + PHASE_SHIFT[p]))).toFixed(1)}`
          return [p, d]
        })
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  )
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Current in phases A, B and C over one electrical cycle">
        <line x1={pad.l} x2={W - pad.r} y1={y(0)} y2={y(0)} stroke="currentColor" strokeOpacity={0.25} strokeWidth={0.5} />
        {[1, -1].map((v) => (
          <line key={v} x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="currentColor" strokeOpacity={0.1} strokeWidth={0.5} strokeDasharray="2 2" />
        ))}
        <text x={pad.l - 4} y={y(1) + 2.5} textAnchor="end" fontSize={7} fill="currentColor" fillOpacity={0.5} className={mono.className}>+I</text>
        <text x={pad.l - 4} y={y(0) + 2.5} textAnchor="end" fontSize={7} fill="currentColor" fillOpacity={0.5} className={mono.className}>0</text>
        <text x={pad.l - 4} y={y(-1) + 2.5} textAnchor="end" fontSize={7} fill="currentColor" fillOpacity={0.5} className={mono.className}>−I</text>
        {[0, 120, 240, 360].map((d) => (
          <text key={d} x={x(d)} y={H - 4} textAnchor="middle" fontSize={7} fill="currentColor" fillOpacity={0.5} className={mono.className}>
            {d}°
          </text>
        ))}
        {["A", "B", "C"].map((p) => (
          <path key={p} d={paths[p]} fill="none" stroke={PHASE_COLOR[p]} strokeWidth={1.4} strokeOpacity={0.9} />
        ))}
        <line x1={x(e)} x2={x(e)} y1={pad.t - 2} y2={pad.t + ph + 2} stroke="currentColor" strokeOpacity={0.6} strokeWidth={0.75} />
        {["A", "B", "C"].map((p) => (
          <circle key={p} cx={x(e)} cy={y(Math.sin(rad(e + PHASE_SHIFT[p]))).toFixed(4)} r={2.6} fill={PHASE_COLOR[p]} stroke="var(--card)" strokeWidth={0.8} />
        ))}
      </svg>
      <div className="mt-1 flex items-center justify-between gap-3">
        <div className="flex gap-3">
          {["A", "B", "C"].map((p) => (
            <span key={p} className={cn(mono.className, "text-[10px] uppercase tracking-[0.08em]")} style={{ color: PHASE_COLOR[p] }}>
              Phase {p}
            </span>
          ))}
        </div>
        <span className={cn(mono.className, "text-[10px] uppercase tracking-[0.08em] text-foreground/50")}>Electrical angle</span>
      </div>
    </div>
  )
}
