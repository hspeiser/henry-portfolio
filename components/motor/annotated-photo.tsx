"use client"

import { useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"
import { mono } from "@/components/notebook"
import { MOTOR_ASSETS, MOTOR_SLUG, type MotorPhoto } from "@/lib/motor"
import { trackEvent } from "@/lib/analytics"

// A photo with leader lines drawn over it. Positions are fractions of the image.
// Each label box is measured after layout and its line runs to the nearest point
// on the box, so nothing crosses its own text at any screen size.

type Box = { x0: number; y0: number; x1: number; y1: number }

export default function AnnotatedPhoto({
  photo,
  className,
  priority,
  base = MOTOR_ASSETS,
  slug = MOTOR_SLUG,
}: {
  photo: MotorPhoto
  className?: string
  priority?: boolean
  base?: string
  slug?: string
}) {
  const [hide, setHide] = useState(false)
  const [boxes, setBoxes] = useState<Box[]>([])
  const wrapRef = useRef<HTMLDivElement>(null)
  const labelRefs = useRef<(HTMLSpanElement | null)[]>([])
  const seen = useRef(false)
  const notes = photo.notes ?? []

  useEffect(() => {
    const wrap = wrapRef.current
    if (!wrap || notes.length === 0) return
    const measure = () => {
      const w = wrap.getBoundingClientRect()
      if (!w.width) return
      setBoxes(
        notes.map((_, i) => {
          const r = labelRefs.current[i]?.getBoundingClientRect()
          if (!r) return { x0: 0, y0: 0, x1: 0, y1: 0 }
          return {
            x0: (r.left - w.left) / w.width,
            y0: (r.top - w.top) / w.height,
            x1: (r.right - w.left) / w.width,
            y1: (r.bottom - w.top) / w.height,
          }
        }),
      )
    }
    const ro = new ResizeObserver(measure)
    ro.observe(wrap)
    measure()
    document.fonts?.ready.then(measure).catch(() => {})
    return () => ro.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photo.file])

  return (
    <figure className={className}>
      <div
        ref={wrapRef}
        className="relative overflow-hidden rounded-2xl bg-muted"
        style={{ aspectRatio: `${photo.w} / ${photo.h}` }}
        onPointerEnter={() => {
          if (seen.current) return
          seen.current = true
          trackEvent.imageView(slug, 0, `${photo.file}.jpg`)
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`${base}/photos/${photo.file}.jpg`}
          srcSet={`${base}/photos/${photo.file}-sm.jpg 1000w, ${base}/photos/${photo.file}.jpg 2000w`}
          sizes="(max-width: 768px) 100vw, 600px"
          alt={photo.alt}
          width={photo.w}
          height={photo.h}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          className="h-full w-full object-cover"
        />
        {notes.length > 0 && (
          <>
            <div className={cn("absolute inset-0 transition-opacity duration-300", hide ? "opacity-0" : "opacity-100")}>
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden>
                {notes.map((n, i) => {
                  const b = boxes[i]
                  if (!b || b.x1 === 0) return null
                  const ex = Math.min(b.x1, Math.max(b.x0, n.x))
                  const ey = Math.min(b.y1, Math.max(b.y0, n.y))
                  return (
                    <line
                      key={i}
                      x1={ex * 100}
                      y1={ey * 100}
                      x2={n.x * 100}
                      y2={n.y * 100}
                      stroke="#ff4a2e"
                      strokeWidth={1.5}
                      vectorEffect="non-scaling-stroke"
                    />
                  )
                })}
              </svg>
              {notes.map((n, i) => (
                <span key={i}>
                  <span
                    className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-signal bg-background/60"
                    style={{ left: `${n.x * 100}%`, top: `${n.y * 100}%` }}
                  />
                  <span
                    ref={(el) => {
                      labelRefs.current[i] = el
                    }}
                    className={cn(
                      mono.className,
                      "absolute max-w-[62%] -translate-y-1/2 rounded bg-background/85 px-1.5 py-1 text-[9px] uppercase leading-tight tracking-[0.05em] text-foreground backdrop-blur sm:max-w-none sm:whitespace-nowrap sm:px-2 sm:text-[11px]",
                      n.lx > 0.5 && "text-right",
                    )}
                    style={n.lx > 0.5 ? { right: `${(1 - n.lx) * 100}%`, top: `${n.ly * 100}%` } : { left: `${n.lx * 100}%`, top: `${n.ly * 100}%` }}
                  >
                    {n.label}
                  </span>
                </span>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setHide((v) => !v)}
              className={cn(
                mono.className,
                "absolute bottom-2.5 right-2.5 rounded-full bg-background/80 px-2.5 py-1 text-[10px] uppercase tracking-[0.08em] text-foreground/80 backdrop-blur transition-colors hover:text-signal",
              )}
            >
              {hide ? "Show labels" : "Hide labels"}
            </button>
          </>
        )}
      </div>
      {photo.caption && <figcaption className="mt-3 text-sm leading-relaxed text-foreground/70">{photo.caption}</figcaption>}
    </figure>
  )
}
