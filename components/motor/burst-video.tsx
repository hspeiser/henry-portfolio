"use client"

import { useEffect, useRef, useState } from "react"
import { Pause, Play, Volume2, VolumeX } from "lucide-react"
import { MOTOR_ASSETS, MOTOR_SLUG } from "@/lib/motor"
import { trackEvent } from "@/lib/analytics"
import { PosterCover, useVideoReady } from "@/components/video-poster"

// The burst clip beside whatever data goes with it. There is no controller log of this
// exact run, so the chart passed in as children is from a later run of the same test.

export default function BurstVideo({ children }: { children?: React.ReactNode }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const ready = useVideoReady(videoRef)
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(true)

  useEffect(() => {
    const v = videoRef.current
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

  return (
    <div className="grid items-start gap-6 md:grid-cols-[4fr_8fr] md:gap-8">
      <figure>
        <div className="relative overflow-hidden rounded-2xl bg-black">
          <video
            ref={videoRef}
            src={`${MOTOR_ASSETS}/video/first-48v.mp4`}
            poster={`${MOTOR_ASSETS}/video/first-48v.jpg`}
            muted={muted}
            loop
            playsInline
            preload="metadata"
            className="aspect-[4/5] w-full object-cover md:aspect-[9/16]"
            onPlay={() => {
              setPlaying(true)
              trackEvent.videoPlay(MOTOR_SLUG, "first-48v.mp4")
            }}
            onPause={() => setPlaying(false)}
          />
          <PosterCover src={`${MOTOR_ASSETS}/video/first-48v.jpg`} ready={ready} />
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
        <figcaption className="mt-3 text-sm leading-relaxed text-foreground/70">
          Acceleration bursts on the 48 volt supply, 300 to 1,200 rpm and back. I was terrified.
        </figcaption>
      </figure>

      <div className="space-y-6 md:space-y-8">
        {children}
      </div>
    </div>
  )
}
