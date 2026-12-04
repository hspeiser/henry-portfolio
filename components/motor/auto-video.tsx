"use client"

import { useEffect, useRef, useState } from "react"
import { Pause, Play, Volume2, VolumeX } from "lucide-react"
import { cn } from "@/lib/utils"
import { MOTOR_ASSETS, MOTOR_SLUG } from "@/lib/motor"
import { trackEvent } from "@/lib/analytics"

// Plays muted while it is on screen and pauses when it scrolls away.
export default function AutoVideo({ file, className, label }: { file: string; className?: string; label: string }) {
  const ref = useRef<HTMLVideoElement>(null)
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
        src={`${MOTOR_ASSETS}/video/${file}.mp4`}
        poster={`${MOTOR_ASSETS}/video/${file}.jpg`}
        muted={muted}
        loop
        playsInline
        preload="metadata"
        aria-label={label}
        className={cn("w-full object-cover", className)}
        onPlay={() => {
          setPlaying(true)
          trackEvent.videoPlay(MOTOR_SLUG, `${file}.mp4`)
        }}
        onPause={() => setPlaying(false)}
      />
      <div className="absolute bottom-3 right-3 flex gap-2">
        <button type="button" onClick={() => (playing ? ref.current?.pause() : ref.current?.play())} aria-label={playing ? "Pause" : "Play"} className={button}>
          {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </button>
        <button type="button" onClick={() => setMuted((m) => !m)} aria-label={muted ? "Turn sound on" : "Mute"} className={button}>
          {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </button>
      </div>
    </div>
  )
}
