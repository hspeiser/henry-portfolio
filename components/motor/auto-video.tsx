"use client"

import { useEffect, useRef, useState } from "react"
import { Pause, Play, Volume2, VolumeX } from "lucide-react"
import { cn } from "@/lib/utils"
import { MOTOR_ASSETS, MOTOR_SLUG } from "@/lib/motor"
import { trackEvent } from "@/lib/analytics"
import { PosterCover, useVideoReady } from "@/components/video-poster"

// Plays muted while it is on screen and pauses when it scrolls away.
export default function AutoVideo({
  file,
  className,
  label,
  base = MOTOR_ASSETS,
  slug = MOTOR_SLUG,
  sound = true,
}: {
  file: string
  className?: string
  label: string
  base?: string
  slug?: string
  sound?: boolean
}) {
  const ref = useRef<HTMLVideoElement>(null)
  const ready = useVideoReady(ref)
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(true)

  useEffect(() => {
    const v = ref.current
    if (!v) return
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) v.play().catch(() => {})
        else v.pause()
      },
      { threshold: 0.4 },
    )
    io.observe(v)
    return () => io.disconnect()
  }, [])

  const button =
    "flex h-9 w-9 items-center justify-center rounded-full bg-background/80 backdrop-blur transition-colors hover:text-signal"

  return (
    <div className="relative overflow-hidden rounded-2xl bg-black">
      <video
        ref={ref}
        src={`${base}/video/${file}.mp4`}
        poster={`${base}/video/${file}.jpg`}
        muted={muted}
        loop
        playsInline
        preload="metadata"
        aria-label={label}
        className={cn("w-full object-cover", className)}
        onPlay={() => {
          setPlaying(true)
          trackEvent.videoPlay(slug, `${file}.mp4`)
        }}
        onPause={() => setPlaying(false)}
      />
      <PosterCover src={`${base}/video/${file}.jpg`} ready={ready} />
      <div className="absolute bottom-3 right-3 flex gap-2">
        <button type="button" onClick={() => (playing ? ref.current?.pause() : ref.current?.play())} aria-label={playing ? "Pause" : "Play"} className={button}>
          {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </button>
        {sound && (
          <button type="button" onClick={() => setMuted((m) => !m)} aria-label={muted ? "Turn sound on" : "Mute"} className={button}>
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        )}
      </div>
    </div>
  )
}
