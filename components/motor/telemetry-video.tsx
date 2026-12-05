"use client"

import { useEffect, useRef, useState } from "react"
import { Pause, Play, Volume2, VolumeX } from "lucide-react"
import data from "@/lib/motor-data.json"
import { cn } from "@/lib/utils"
import { mono } from "@/components/notebook"
import { MOTOR_ASSETS, MOTOR_SLUG } from "@/lib/motor"
import { trackEvent } from "@/lib/analytics"
import { PosterCover, useVideoReady } from "@/components/video-poster"

// The clip was shot during the back-EMF test. The readout is the controller's own
// log from the same 39 seconds, lined up using the motor's pitch in the audio track.

type Row = [number, number, number, number | null, number]
const rows = data.sweepTelemetry as Row[]
const DURATION = 39.3
const MAX_RPM = 1900

function sample(t: number) {
  let i = 0
  while (i < rows.length - 2 && rows[i + 1][0] < t) i++
  const a = rows[i]
  const b = rows[i + 1]
  const f = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0] || 1)))
  // average the current over about a second, it is noisy at 5 Hz
  const lo = Math.max(0, i - 2)
  const hi = Math.min(rows.length, i + 3)
  let iq = 0
  for (let k = lo; k < hi; k++) iq += rows[k][2]
  return { rpm: a[1] + (b[1] - a[1]) * f, iq: iq / (hi - lo), target: a[3] }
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
    let raf = 0
    const tick = () => {
      setT(v.currentTime)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) v.play().catch(() => {})
        else v.pause()
      },
      { threshold: 0.5 },
    )
    io.observe(v)
    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
    }
  }, [])

  const now = sample(t)
  const w = 1000
  const h = 120
  const path = rows
    .filter((r) => r[0] >= 0)
    .map((r, i) => `${i ? "L" : "M"}${((r[0] / DURATION) * w).toFixed(1)},${(h - (r[1] / MAX_RPM) * h).toFixed(1)}`)
    .join("")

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
            preload="metadata"
            className="aspect-video w-full object-cover"
            onPlay={() => {
              setPlaying(true)
              trackEvent.videoPlay(MOTOR_SLUG, "speed-sweep.mp4")
            }}
            onPause={() => setPlaying(false)}
          />
          <PosterCover src={`${MOTOR_ASSETS}/video/speed-sweep.jpg`} ready={ready} />
          <div className="pointer-events-none absolute left-3 top-3 rounded-xl bg-background/80 px-3 py-2 backdrop-blur md:left-5 md:top-5 md:px-4 md:py-3">
            <div className={cn(mono.className, "text-[10px] uppercase tracking-[0.08em] text-foreground/55")}>Logged speed</div>
            <div className={cn(mono.className, "text-3xl tabular-nums leading-none md:text-5xl")}>
              {Math.round(now.rpm).toLocaleString()}
              <span className="ml-1.5 text-xs text-foreground/55 md:text-sm">rpm</span>
            </div>
            <div className={cn(mono.className, "mt-1.5 text-[10px] uppercase tracking-[0.08em] text-foreground/70 md:text-[11px]")}>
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
              <path d={path} fill="none" stroke="rgba(241,240,236,0.3)" strokeWidth={2} vectorEffect="non-scaling-stroke" />
              <line x1={(t / DURATION) * w} x2={(t / DURATION) * w} y1={0} y2={h} stroke="#ff4a2e" strokeWidth={2} vectorEffect="non-scaling-stroke" />
            </svg>
          </div>
          <div className={cn(mono.className, "flex justify-between text-[10px] uppercase tracking-[0.08em] text-foreground/50")}>
            <span>0 s</span>
            <span className="hidden sm:inline">Speed from the controller log, 5 samples a second</span>
            <span className="sm:hidden">Controller log</span>
            <span>39 s</span>
          </div>
        </div>
      </div>
      <figcaption className="mt-3 text-sm leading-relaxed text-foreground/70">
        The motor stepping from 300 up to 1,800 rpm, about five seconds per step. The readout is the speed the controller logged during this
        same run, synced to the video.
      </figcaption>
    </figure>
  )
}
