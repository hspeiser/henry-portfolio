"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { Pause, Play, Volume2, VolumeX } from "lucide-react"
import { cn } from "@/lib/utils"
import { mono } from "@/components/notebook"
import { ROCKET_ASSETS, ROCKET_SLUG } from "@/lib/rocket"
import { trackEvent } from "@/lib/analytics"
import { INK } from "@/components/motor/charts"
import { PosterCover, useVideoReady, watchVideoTime } from "@/components/video-poster"

// A test fire with the load cell log from the same burn drawn over it. Each clip was lined up by
// the flame itself: where it lights and where it goes out against where the log starts and stops.

type Pts = [number, number][]
function at(points: [number, number][], t: number) {
  if (t <= points[0][0] || t >= points[points.length - 1][0]) return 0
  let i = 0
  while (i < points.length - 2 && points[i + 1][0] < t) i++
  const [t0, f0] = points[i]
  const [t1, f1] = points[i + 1]
  return f0 + (f1 - f0) * Math.min(1, Math.max(0, (t - t0) / (t1 - t0 || 1)))
}

export default function ThrustVideo({
  file,
  measured,
  sim,
  ignition,
  duration,
  maxN = 140,
  burnEnd,
  caption,
  readout = "left",
}: {
  file: string
  measured: Pts
  sim?: Pts
  ignition: number // seconds into the clip where the log crosses 2 N
  duration: number
  maxN?: number
  burnEnd: number // seconds after ignition when the readout says burned out
  caption: string
  readout?: "left" | "right" // which top corner the thrust number sits in, so it doesn't cover the motor
}) {
  const DURATION = duration
  const IGNITION = ignition
  const MAX_N = maxN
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

  const burnT = t - IGNITION
  const now = Math.max(0, at(measured, burnT))
  const w = 1000
  const h = 120
  const paths = useMemo(() => {
    const path = (points: Pts) => points.map(([bt, force], i) => {
      const x = ((bt + IGNITION) / DURATION) * w
      const y = h - (Math.max(0, force) / MAX_N) * h
      return `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`
    }).join("")
    return { measured: path(measured), sim: sim && path(sim) }
  }, [measured, sim, IGNITION, DURATION, MAX_N])

  const seek = (e: React.PointerEvent<HTMLDivElement>) => {
    const v = videoRef.current
    if (!v) return
    const r = e.currentTarget.getBoundingClientRect()
    v.currentTime = Math.min(DURATION - 0.05, Math.max(0, ((e.clientX - r.left) / r.width) * DURATION))
  }

  return (
    <figure>
      <div className="overflow-hidden rounded-2xl bg-card">
        <div className="relative">
          <video
            ref={videoRef}
            src={`${ROCKET_ASSETS}/video/${file}.mp4`}
            poster={`${ROCKET_ASSETS}/video/${file}.jpg`}
            muted={muted}
            loop
            playsInline
            preload="none"
            className="aspect-video w-full object-cover"
            onPlay={() => {
              setPlaying(true)
              trackEvent.videoPlay(ROCKET_SLUG, `${file}.mp4`)
            }}
            onPause={() => setPlaying(false)}
          />
          <PosterCover src={`${ROCKET_ASSETS}/video/${file}.jpg`} ready={ready} />
          <div className={cn("pointer-events-none absolute top-3 rounded-xl bg-background/80 px-3 py-2 backdrop-blur md:top-5 md:px-4 md:py-3", readout === "right" ? "right-3 md:right-5" : "left-3 md:left-5")}>
            <div className={cn(mono.className, "text-[10px] uppercase tracking-[0.08em] text-foreground/55")}>Measured thrust</div>
            <div className={cn(mono.className, "text-3xl tabular-nums leading-none md:text-5xl")}>
              {now.toFixed(0)}
              <span className="ml-1.5 text-xs text-foreground/55 md:text-sm">N</span>
            </div>
            <div className={cn(mono.className, "mt-1.5 text-[10px] uppercase tracking-[0.08em] text-foreground/70 md:text-[11px]")}>
              {burnT < 0 ? "waiting for ignition" : burnT > burnEnd ? "burned out" : sim ? `sim says ${Math.max(0, at(sim, burnT)).toFixed(0)} N` : "load cell"}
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
              {sim && <path d={paths.sim} fill="none" stroke={INK.sim} strokeWidth={1.5} strokeDasharray="5 4" vectorEffect="non-scaling-stroke" />}
              <path d={paths.measured} fill="none" stroke="rgba(241,240,236,0.55)" strokeWidth={2} vectorEffect="non-scaling-stroke" />
              <line x1={(t / DURATION) * w} x2={(t / DURATION) * w} y1={0} y2={h} stroke="#ff4a2e" strokeWidth={2} vectorEffect="non-scaling-stroke" />
            </svg>
          </div>
          <div className={cn(mono.className, "flex justify-between text-[10px] uppercase tracking-[0.08em] text-foreground/50")}>
            <span>0 s</span>
            <span className="hidden sm:inline">{sim ? "Load cell, solid · openMotor, dashed" : "Load cell"}</span>
            <span className="sm:hidden">{sim ? "Load cell vs sim" : "Load cell"}</span>
            <span>{DURATION.toFixed(0)} s</span>
          </div>
        </div>
      </div>
      <figcaption className="mt-3 text-sm leading-relaxed text-foreground/70">
        {caption}
      </figcaption>
    </figure>
  )
}
