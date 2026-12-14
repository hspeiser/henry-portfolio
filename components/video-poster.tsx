"use client"

import { useEffect, useState, type RefObject } from "react"
import { cn } from "@/lib/utils"

// Phones drop the poster as soon as play() is called and show black until the first frame decodes.
// This keeps a copy of the poster on top until a real frame has been drawn, and starts buffering the
// video a screen or so before it scrolls into view so that gap is short.
export function useVideoReady(ref: RefObject<HTMLVideoElement | null>) {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const v = ref.current
    if (!v) return
    let done = false
    const show = () => {
      if (!done) {
        done = true
        setReady(true)
      }
    }
    const onPlaying = () => {
      const rvfc = (v as HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number }).requestVideoFrameCallback
      if (rvfc) rvfc.call(v, show)
      else if (v.currentTime > 0) show()
    }
    const onTime = () => {
      if (v.currentTime > 0.05 && !v.paused) show()
    }
    const onSeeked = () => show()
    v.addEventListener("playing", onPlaying)
    v.addEventListener("timeupdate", onTime)
    v.addEventListener("seeked", onSeeked)

    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && v.preload !== "auto") v.preload = "auto"
      },
      { rootMargin: "800px 0px" },
    )
    io.observe(v)

    return () => {
      v.removeEventListener("playing", onPlaying)
      v.removeEventListener("timeupdate", onTime)
      v.removeEventListener("seeked", onSeeked)
      io.disconnect()
    }
  }, [ref])

  return ready
}

export function PosterCover({ src, ready, className }: { src: string; ready: boolean; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-0 h-full w-full object-cover transition-opacity duration-200",
        ready ? "opacity-0" : "opacity-100",
        className,
      )}
    />
  )
}

// Keep overlays in sync while playing and after a paused seek, without polling idle videos.
export function watchVideoTime(video: HTMLVideoElement, update: () => void) {
  let frame = 0
  const tick = () => {
    update()
    frame = video.paused || video.ended ? 0 : requestAnimationFrame(tick)
  }
  const start = () => {
    if (!frame) tick()
  }
  const stop = () => {
    cancelAnimationFrame(frame)
    frame = 0
    update()
  }
  video.addEventListener("playing", start)
  video.addEventListener("pause", stop)
  video.addEventListener("waiting", stop)
  video.addEventListener("seeked", update)
  start()
  return () => {
    cancelAnimationFrame(frame)
    video.removeEventListener("playing", start)
    video.removeEventListener("pause", stop)
    video.removeEventListener("waiting", stop)
    video.removeEventListener("seeked", update)
  }
}
