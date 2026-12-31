"use client"

import { useEffect, useRef, useState } from "react"
import { Pause, Play, Volume2, VolumeX } from "lucide-react"
import data from "@/lib/motor-data.json"
import { INK, LineChart } from "@/components/motor/charts"
import { cn } from "@/lib/utils"
import { Label, mono } from "@/components/notebook"
import { MOTOR_ASSETS, MOTOR_SLUG } from "@/lib/motor"
import { trackEvent } from "@/lib/analytics"
import { PosterCover, useVideoReady, watchVideoTime } from "@/components/video-poster"

// The 20 amp burst on 52 volts beside its own log (PWR_burst_20A_20261230-145635). They were lined up
// by matching a tone in the clip's sound, 13 times per turn, to the logged speed.
// The clip is one take at real speed. The motor spins up to 600 rpm, does the burst and stops again.
// The log only covers the burst itself, so nothing is shown before that.

const rows = data.burst20 as [number, number, number][] // ms, rpm, watts from the supply, 5 ms averages
const LOG_START = 3.3225 // where the log's zero falls in the clip, in seconds
const LOG_LENGTH = 510 // ms

const logTime = (t: number) => 1000 * (t - LOG_START)

function sample(ms: number): [number, number, number] {
  const at = Math.min(rows[rows.length - 1][0], Math.max(rows[0][0], ms))
  let i = 0
  while (i < rows.length - 2 && rows[i + 1][0] < at) i++
  const [a, b] = [rows[i], rows[i + 1]]
  const f = (at - a[0]) / (b[0] - a[0])
  return [at, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]
}

function Trace({
  label,
  unit,
  column,
  max,
  min = 0,
  color,
  now,
  live,
  onScrub,
}: {
  label: string
  unit: string
  column: 1 | 2
  max: number
  min?: number
  color: string
  now: [number, number, number] | null // null until the log starts
  live: boolean // show the value under the cursor, instead of the highest so far
  onScrub: (ms: number) => void
}) {
  const points = rows.map((r) => [r[0], r[column]] as [number, number])
  const here: [number, number] | null = now && [now[0], now[column]]
  const soFar = here ? [...points.filter((p) => p[0] < here[0]), here] : []
  const peak = points.reduce((a, b) => (b[1] > a[1] ? b : a))
  const reached = here !== null && here[0] >= peak[0]
  const value = !here ? null : live ? here[1] : Math.max(...soFar.map((p) => p[1]))

  const scrub = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.type === "pointermove" && !e.currentTarget.hasPointerCapture(e.pointerId)) return
    if (e.type === "pointerdown") e.currentTarget.setPointerCapture(e.pointerId)
    const box = e.currentTarget.getBoundingClientRect()
    const [left, right] = box.width < 520 ? [40, 14] : [50, 20] // the chart's own margins
    onScrub(Math.min(LOG_LENGTH, Math.max(0, ((e.clientX - box.left - left) / (box.width - left - right)) * LOG_LENGTH)))
  }

  return (
    <div>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <Label>{label}</Label>
        <span className={cn(mono.className, "text-2xl tabular-nums leading-none md:text-4xl")} style={{ color }}>
          {value === null ? "–" : Math.round(value).toLocaleString()}
          <span className="ml-1.5 text-xs text-foreground/55 md:text-sm">{unit}</span>
        </span>
      </div>
      <div className="cursor-ew-resize touch-pan-y select-none" onPointerDown={scrub} onPointerMove={scrub}>
        <LineChart
          height={200}
          legend
          xLabel="milliseconds"
          yLabel={unit}
          xDomain={[0, LOG_LENGTH]}
          yDomain={[min, max]}
          series={[
            { name: "whole burst", color: "rgba(241,240,236,0.22)", points, width: 1.25, labelAt: "none" },
            ...(here
              ? [
                  { name: "so far", color, points: soFar, labelAt: "none" as const },
                  { name: "now", color, points: [here], dots: true, line: false, labelAt: "none" as const },
                ]
              : []),
          ]}
          marks={reached ? [{ x: peak[0], label: `max ${peak[1].toLocaleString()} ${unit}` }] : undefined}
        />
      </div>
    </div>
  )
}

export default function BurstVideo() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const ready = useVideoReady(videoRef)
  const [t, setT] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(true)
  const [scrubbing, setScrubbing] = useState(false)

  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    const stopWatching = watchVideoTime(v, () => setT(v.currentTime))
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) v.play().catch(() => {})
        else v.pause()
      },
      { threshold: 0.4 },
    )
    io.observe(v)
    return () => {
      stopWatching()
      io.disconnect()
    }
  }, [])

  const now = scrubbing || t >= LOG_START ? sample(logTime(t)) : null
  const scrub = (ms: number) => {
    const v = videoRef.current
    if (!v) return
    v.pause()
    setScrubbing(true)
    v.currentTime = LOG_START + ms / 1000
    setT(LOG_START + ms / 1000) // move the graphs now, the frame follows when it has loaded
  }
  const button =
    "flex h-9 w-9 items-center justify-center rounded-full bg-background/80 backdrop-blur transition-colors hover:text-signal"

  return (
    <figure>
      <div className="grid items-center gap-6 rounded-2xl bg-card p-4 md:grid-cols-2 md:gap-8 md:p-6">
        <div className="relative overflow-hidden rounded-xl bg-black">
          <video
            ref={videoRef}
            src={`${MOTOR_ASSETS}/video/burst-20a.mp4`}
            poster={`${MOTOR_ASSETS}/video/burst-20a.jpg`}
            muted={muted}
            loop
            playsInline
            preload="none"
            aria-label="The motor speeding up from 600 to 2,600 rpm and slowing down again"
            className="block aspect-square w-full object-cover"
            onPlay={() => {
              setPlaying(true)
              setScrubbing(false)
              trackEvent.videoPlay(MOTOR_SLUG, "burst-20a.mp4")
            }}
            onPause={() => setPlaying(false)}
          />
          <PosterCover src={`${MOTOR_ASSETS}/video/burst-20a.jpg`} ready={ready} />
          <div className="absolute bottom-3 right-3 flex gap-2">
            <button type="button" onClick={() => (playing ? videoRef.current?.pause() : videoRef.current?.play())} aria-label={playing ? "Pause" : "Play"} className={button}>
              {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>
            <button type="button" onClick={() => setMuted((m) => !m)} aria-label={muted ? "Unmute" : "Mute"} className={button}>
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
          </div>
        </div>
        <div className="min-w-0 space-y-6">
          <Trace label={scrubbing ? "Power from the supply" : "Max power"} unit="watts" column={2} min={-60} max={800} color={INK.third} now={now} live={scrubbing} onScrub={scrub} />
          <Trace label={scrubbing ? "Speed" : "Max speed"} unit="rpm" column={1} max={3500} color={INK.measured} now={now} live={scrubbing} onScrub={scrub} />
        </div>
      </div>
      <figcaption className="mt-3 text-sm leading-relaxed text-foreground/70">
        The hardest burst I&apos;ve run, 20 amps on a 52 volt supply. It goes from 600 to over 2,400 rpm in about 50
        milliseconds.
      </figcaption>
    </figure>
  )
}
