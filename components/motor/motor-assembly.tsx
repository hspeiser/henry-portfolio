"use client"

import { useCallback, useEffect, useRef, useState, type ComponentType } from "react"
import type { AssemblyProps } from "@/components/assembly-viewer"
import { mono } from "@/components/notebook"
import styles from "./studio.module.css"


// The stills are frames of the live model, one per stage. The first one holds the space until
// WebGL has drawn, and if it never does they step through the same scroll range.
type ProgressiveProps = AssemblyProps & {
  assetRoot: string
  loadViewer: () => Promise<{ default: ComponentType<AssemblyProps> }>
}
export function ProgressiveAssembly({ assetRoot, loadViewer, ...props }: ProgressiveProps) {
  const section = useRef<HTMLDivElement>(null)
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
    const update = () => {
      const rect = el.getBoundingClientRect()
      const p = Math.max(0, Math.min(1, -rect.top / Math.max(1, rect.height - innerHeight)))
      setIndex(Math.min(count - 1, Math.floor(p * count + 0.4)))
    }
    update()
    window.addEventListener("scroll", update, { passive: true })
    window.addEventListener("resize", update)
    return () => {
      window.removeEventListener("scroll", update)
      window.removeEventListener("resize", update)
    }
  }, [ready, count, mode])

  const showModel = useCallback(() => setReady(true), [])
  const showFrames = useCallback(() => {
    setReady(false)
    setViewer(null)
    setMode("failed")
  }, [])
  const still = mode === "failed" ? index : 0
  const stage = props.stages[still]
  return (
    <div ref={section} className={styles.studio} style={{ height: (count + 1) * 80 + "vh" }}>
      {Viewer && <div className="absolute inset-0" style={{ visibility: ready ? "visible" : "hidden" }}>
        <Viewer {...props} onReady={showModel} onFailure={showFrames} />
      </div>}
      {!ready && (
        <div className={styles.preview}>
          <picture>
            <source media="(max-aspect-ratio: 21/20)" srcSet={`${assetRoot}/stage-${still}-tall.webp`} />
            <img src={`${assetRoot}/stage-${still}.webp`} alt={stage.title} />
          </picture>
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
