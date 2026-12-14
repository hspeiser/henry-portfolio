"use client"

import { useCallback, useEffect, useRef, useState, type ComponentType } from "react"
import type { AssemblyProps } from "@/components/assembly-viewer"
import { mono } from "@/components/notebook"
import { createScrollFilm } from "./scroll-film"
import styles from "./studio.module.css"


// The Cycles renders and the live model use the same scroll range. Keep the
// current frame visible until WebGL has actually drawn, even on a failed download.
type ProgressiveProps = AssemblyProps & {
  assetRoot: string
  loadViewer: () => Promise<{ default: ComponentType<AssemblyProps> }>
}
export function ProgressiveAssembly({ assetRoot, loadViewer, ...props }: ProgressiveProps) {
  const section = useRef<HTMLDivElement>(null)
  const filmCanvas = useRef<HTMLCanvasElement>(null)
  const [near, setNear] = useState(false)
  const [Viewer, setViewer] = useState<ComponentType<AssemblyProps> | null>(null)
  const [mode, setMode] = useState<"auto" | "request" | "failed">("auto")
  const [ready, setReady] = useState(false)
  const [index, setIndex] = useState(0)
  const count = props.stages.length

  // The poster is server rendered. Defer only the heavy interactive viewer.
  useEffect(() => {
    if (!section.current || !("IntersectionObserver" in window)) {
      setNear(true)
      return
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      setNear(true)
      observer.disconnect()
    }, { rootMargin: "800px 0px" })
    observer.observe(section.current)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!near) return
    // A bandwidth estimate never disables scroll animation. Stream the small
    // model once and let the renderer adapt to the device's actual frame time.
    if (mode !== "auto" && mode !== "request") return
    if (!window.WebGL2RenderingContext) {
      setMode("failed")
      return
    }
    let active = true
    loadViewer().then(module => {
      if (active) setViewer(() => module.default)
    }).catch(() => { if (active) setMode("failed") })
    return () => { active = false }
  }, [mode, near, loadViewer])

  useEffect(() => {
    if (ready || mode !== "failed" || !section.current) return
    const el = section.current
    const film = filmCanvas.current ? createScrollFilm(filmCanvas.current, assetRoot, count - 1) : null
    let raf = 0
    let target = 0
    let position = 0
    let last = 0
    const paint = (now: number) => {
      raf = 0
      const elapsed = (now - last) / 1000
      last = now
      const dt = Math.min(0.05, elapsed)
      const previous = position
      const limit = Math.min(0.1, dt * 5) / count
      const delta = (target - position) * (1 - Math.exp(-7.5 * dt))
      position += Math.max(-limit, Math.min(limit, delta))
      if (Math.abs(target - position) < 0.0005) position = target
      const x = Math.min(count - 1, position * count)
      // A sheet arriving late should continue from the previous pose.
      if (film && !film.seek(x)) position = previous
      else setIndex(Math.min(count - 1, Math.floor(x + 0.4)))
      if (position !== target) raf = requestAnimationFrame(paint)
    }
    const update = () => {
      const rect = el.getBoundingClientRect()
      target = Math.max(0, Math.min(1, -rect.top / Math.max(1, rect.height - innerHeight)))
      if (!raf) raf = requestAnimationFrame(paint)
    }
    update()
    window.addEventListener("scroll", update, { passive: true })
    window.addEventListener("resize", update)
    return () => {
      cancelAnimationFrame(raf)
      film?.dispose()
      window.removeEventListener("scroll", update)
      window.removeEventListener("resize", update)
    }
  }, [ready, count, mode, assetRoot])

  const showModel = useCallback(() => setReady(true), [])
  const showFrames = useCallback(() => {
    setReady(false)
    setViewer(null)
    setMode("failed")
  }, [])
  const stage = props.stages[mode === "failed" ? index : 0]
  return (
    <div ref={section} className={styles.studio} style={{ height: (count + 1) * 95 + "vh" }}>
      {Viewer && <div className="absolute inset-0" style={{ visibility: ready ? "visible" : "hidden" }}>
        <Viewer {...props} onReady={showModel} onFailure={showFrames} />
      </div>}
      {!ready && (
        <div className={styles.preview}>
          {mode === "failed" && <canvas ref={filmCanvas} width={720} height={576} aria-hidden />}
          <img src={`${assetRoot}/stage-${mode === "failed" && index < count - 1 ? index : 0}.webp`} alt={stage.title} width={900} height={720} />
          <div className={styles.caption}>
            <div className={mono.className + " text-[11px] uppercase tracking-wider"}>
              <span className="mr-3 text-signal">0{index + 1} / 0{count}</span>{stage.kicker}
            </div>
            <h3 className="mt-2 text-2xl font-semibold leading-tight tracking-tight md:text-4xl">{stage.title}</h3>
            <p className="mt-3 text-sm leading-relaxed text-foreground/80 md:text-base">{stage.body}</p>
          </div>
          {mode === "failed" && typeof window !== "undefined" && !!window.WebGL2RenderingContext && (
            <button className="absolute right-4 top-4 rounded-full border border-white/20 bg-black/70 px-4 py-2 text-sm text-white/80"
              onClick={() => setMode("request")}>Retry 3D</button>
          )}
        </div>
      )}
    </div>
  )
}

const loadMotor = () => import("./exploded-motor")
export default function MotorAssembly(props: AssemblyProps) {
  return <ProgressiveAssembly {...props} assetRoot="/motor" loadViewer={loadMotor} />
}
