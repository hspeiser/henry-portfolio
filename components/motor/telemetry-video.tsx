"use client"

import { useEffect, useRef, useState } from "react"
import { Pause, Play, Volume2, VolumeX } from "lucide-react"
import data from "@/lib/motor-data.json"
import { INK } from "@/components/motor/charts"
import { cn } from "@/lib/utils"
import { mono } from "@/components/notebook"
import { MOTOR_ASSETS, MOTOR_SLUG } from "@/lib/motor"
import { trackEvent } from "@/lib/analytics"
import { PosterCover, useVideoReady, watchVideoTime } from "@/components/video-poster"

// The clip was shot during the back-EMF test. The readout is the controller's own
// log from the same 39 seconds, lined up using the motor's pitch in the audio track.

// seconds, rpm, amps, target rpm, supply volts, watts (supply volts times supply amps)
type Row = [number, number, number, number | null, number, number]
const rows = data.sweepTelemetry as Row[]
const DURATION = 39.3
const MAX_RPM = 1900
const MAX_WATTS = 60

const w = 1000
const h = 120

// The log only catches 5 samples a second and the current swings within a turn, so average the neighbors.
function average(i: number, column: 2 | 5, reach: number) {
  const near = rows.slice(Math.max(0, i - reach), i + reach + 1)
  return near.reduce((sum, r) => sum + r[column], 0) / near.length
}
const watts = rows.map((_, i) => average(i, 5, 4)) // about two seconds

const trace = (values: number[], max: number) =>
  rows
    .map((r, i) => [r[0], values[i]])
    .filter(([t]) => t >= 0)
    .map(([t, v], i) => `${i ? "L" : "M"}${((t / DURATION) * w).toFixed(1)},${(h - (v / max) * h).toFixed(1)}`)
    .join("")
const speedPath = trace(rows.map((r) => r[1]), MAX_RPM)
const wattsPath = trace(watts, MAX_WATTS)

function sample(t: number) {
  let i = 0
  while (i < rows.length - 2 && rows[i + 1][0] < t) i++
  const a = rows[i]
  const b = rows[i + 1]
  const f = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0] || 1)))
  const between = (x: number, y: number) => x + (y - x) * f
  return { rpm: between(a[1], b[1]), watts: between(watts[i], watts[i + 1]), iq: average(i, 2, 2), target: a[3] }
}

// a fixed width keeps the box from resizing as the digits change
function Readout({ label, value, unit, chars, color }: { label: string; value: string; unit: string; chars: number; color?: string }) {
  return (
    <div className={mono.className}>
      <div className="text-[9px] uppercase tracking-[0.08em] text-foreground/55 md:text-[10px]">{label}</div>
      <div className="whitespace-nowrap text-xl tabular-nums leading-none md:text-5xl" style={{ color }}>
        <span className="inline-block" style={{ minWidth: `${chars}ch` }}>
          {value}
        </span>
        <span className="ml-1.5 text-xs text-foreground/55 md:text-sm">{unit}</span>
      </div>
    </div>
  )
}

export default function TelemetryVideo() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const ready = useVideoReady(videoRef)
  const [t, setT] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(true)

  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    const stopWatching = watchVideoTime(v, () => {
      setT(v.currentTime)
    })
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) v.play().catch(() => {})
        else v.pause()
      },
      { threshold: 0.5 },
    )
    io.observe(v)
    return () => {
      stopWatching()
      io.disconnect()
    }
  }, [])

  const now = sample(t)
  const seek = (e: React.PointerEvent<HTMLDivElement>) => {
    const v = videoRef.current
    if (!v) return
    const r = e.currentTarget.getBoundingClientRect()
    v.currentTime = Math.min(DURATION - 0.1, Math.max(0, ((e.clientX - r.left) / r.width) * DURATION))
  }

  return (
    <figure>
      <div className="overflow-hidden rounded-2xl bg-card">
        <div className="relative">
          <video
            ref={videoRef}
            src={`${MOTOR_ASSETS}/video/speed-sweep.mp4`}
            poster={`${MOTOR_ASSETS}/video/speed-sweep.jpg`}
            muted={muted}
            loop
            playsInline
            preload="none"
            className="aspect-video w-full object-cover"
            onPlay={() => {
              setPlaying(true)
              trackEvent.videoPlay(MOTOR_SLUG, "speed-sweep.mp4")
            }}
            onPause={() => setPlaying(false)}
          />
          <PosterCover src={`${MOTOR_ASSETS}/video/speed-sweep.jpg`} ready={ready} />
          <div className="pointer-events-none absolute left-2 top-2 rounded-lg bg-background/80 px-2.5 py-1.5 md:rounded-xl backdrop-blur md:left-5 md:top-5 md:px-4 md:py-3">
            <div className="flex gap-4 md:gap-8">
              <Readout label="Logged speed" value={Math.round(now.rpm).toLocaleString()} unit="rpm" chars={5} />
              <Readout label="Power" value={String(Math.round(now.watts))} unit="W" chars={2} color={INK.second} />
            </div>
            <div className={cn(mono.className, "mt-1.5 hidden text-[11px] uppercase tracking-[0.08em] text-foreground/70 md:block")}>
              {now.target ? `holding ${now.target}` : "ramping down"} · {now.iq.toFixed(2)} A
            </div>
          </div>
          <div className="absolute bottom-3 right-3 flex gap-2">
            <button
              type="button"
              onClick={() => (playing ? videoRef.current?.pause() : videoRef.current?.play())}
              aria-label={playing ? "Pause" : "Play"}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-background/80 backdrop-blur transition-colors hover:text-signal"
            >
              {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? "Unmute" : "Mute"}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-background/80 backdrop-blur transition-colors hover:text-signal"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
          </div>
        </div>
        <div className="px-3 pb-3 pt-2 md:px-5 md:pb-4">
          <div className="cursor-pointer touch-none" onPointerDown={seek}>
            <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="h-14 w-full md:h-20" aria-hidden>
              <path d={speedPath} fill="none" stroke="rgba(241,240,236,0.45)" strokeWidth={2} vectorEffect="non-scaling-stroke" />
              <path d={wattsPath} fill="none" stroke={INK.second} strokeWidth={2} vectorEffect="non-scaling-stroke" />
              <line x1={(t / DURATION) * w} x2={(t / DURATION) * w} y1={0} y2={h} stroke="#ff4a2e" strokeWidth={2} vectorEffect="non-scaling-stroke" />
            </svg>
          </div>
          <div className={cn(mono.className, "flex justify-between text-[10px] uppercase tracking-[0.08em] text-foreground/50")}>
            <span>0 s</span>
            <span>
              <span className="text-foreground/80">Speed</span> and <span style={{ color: INK.second }}>power</span>
              <span className="hidden sm:inline"> from the controller log, 5 samples a second</span>
            </span>
            <span>39 s</span>
          </div>
        </div>
      </div>
      <figcaption className="mt-3 text-sm leading-relaxed text-foreground/70">
        The motor stepping from 300 up to 1,800 rpm, about five seconds per step. The speed and power are what the controller logged during
        this same run, synced to the video. Power is what it pulls from the 48 volt supply with nothing on the shaft, averaged over about two
        seconds because it jumps around.
      </figcaption>
    </figure>
  )
}
