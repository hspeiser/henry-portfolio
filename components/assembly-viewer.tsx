"use client"

import { useEffect, useRef, useState } from "react"
import * as THREE from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"
import { createAssemblyRenderer } from "@/components/assembly-renderer"
import { cn } from "@/lib/utils"
import { mono } from "@/components/notebook"
import type { ExplodeStage } from "@/lib/motor"

// Scroll driven exploded view. The motor axis is local +Z in millimetres,
// every part is its own mesh, and each stage adds one more offset on top.

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
export const ease = (t: number) => t * t * (3 - 2 * t)

type Part = {
  mesh: THREE.Mesh
  name: string
  center: THREE.Vector3
  radial: THREE.Vector3
  index: number
}

export type AssemblyProps = { stages: ExplodeStage[]; modelUrl: string; onReady?: () => void; onFailure?: () => void }

export type AssemblyMotion = (spin: THREE.Group) => {
  add(mesh: THREE.Mesh, name: string): void
  update(frame: {
    parts: Part[]
    x: number
    p: number
    dt: number
    N: number
    now: number
    pixelsPerUnit: number
  }): { mid: number; len: number; across: number }
  dispose?(): void
}

type ViewerProps = AssemblyProps & {
  createMotion: AssemblyMotion
  materialFor: (name: string) => THREE.MeshStandardMaterial
  fallbackImage: string
  studio?: boolean
  initialDistance?: number
  wideFraction?: number
  minDistance?: number
}

export default function AssemblyViewer({
  stages, modelUrl, createMotion, materialFor, fallbackImage, studio = false, onReady, onFailure, initialDistance = 520, wideFraction = 0.64, minDistance = 0,
}: ViewerProps) {
  const sectionRef = useRef<HTMLDivElement>(null)
  const stickyRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const labelRefs = useRef<Record<string, HTMLDivElement | null>>({})
  const [stage, setStage] = useState(0)
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading")
  const [isWide, setIsWide] = useState(true)

  const failed = status === "failed"
  useEffect(() => {
    const section = sectionRef.current
    const sticky = stickyRef.current
    const canvas = canvasRef.current
    if (failed || !section || !sticky || !canvas) return
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(22, 1, 10, 5000)
    camera.layers.enable(1)
    let disposed = false
    let renderer: ReturnType<typeof createAssemblyRenderer>
    try {
      renderer = createAssemblyRenderer(canvas, scene, camera, studio)
    } catch {
      if (onFailure) onFailure()
      else setStatus("failed")
      return
    }
    const root = new THREE.Group() // tilts the motor axis on screen
    const spin = new THREE.Group() // scroll driven rotation about the axis
    const motion = createMotion(spin)
    root.add(spin)
    scene.add(root)

    const parts: Part[] = []
    const candidates = new Map<string, Part[]>()
    const fail = () => {
      if (!disposed) {
        if (onFailure) onFailure()
        else setStatus("failed")
      }
    }
    canvas.addEventListener("webglcontextlost", fail)

    const loader = new GLTFLoader()
    loader.setMeshoptDecoder(MeshoptDecoder)
    loader.load(
      modelUrl,
      (gltf) => {
        if (disposed) return
        const meshes: THREE.Mesh[] = []
        gltf.scene.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh)
        })
        const seen = new Set<THREE.BufferGeometry>()
        const shared = new Set<THREE.BufferGeometry>()
        for (const { geometry } of meshes) {
          if (seen.has(geometry)) shared.add(geometry)
          seen.add(geometry)
        }
        for (const mesh of meshes) {
          const name = mesh.name || mesh.parent?.name || ""
          const idx = parseInt(name.split("_").pop() ?? "0", 10) || 0
          if (name.startsWith("lam_") && idx >= 30) continue
          mesh.updateWorldMatrix(true, false)
          // Repeated plates are drawn as one InstancedMesh. The other entries
          // need just their CAD bounds and transforms for the callout anchors.
          const proxy = studio && name.startsWith("lam_") && idx > 1
          if (proxy) {
            mesh.geometry.computeBoundingBox()
            const box = mesh.geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld)
            mesh.geometry = new THREE.BufferGeometry()
            mesh.geometry.boundingBox = box
          } else {
            if (shared.has(mesh.geometry)) mesh.geometry = mesh.geometry.clone()
            const src = mesh.geometry.getAttribute("position")
            const flat = new Float32Array(src.count * 3)
            for (let i = 0; i < src.count; i++) {
              flat[i * 3] = src.getX(i)
              flat[i * 3 + 1] = src.getY(i)
              flat[i * 3 + 2] = src.getZ(i)
            }
            mesh.geometry.setAttribute("position", new THREE.BufferAttribute(flat, 3))
            mesh.geometry.applyMatrix4(mesh.matrixWorld)
            mesh.geometry.computeBoundingBox()
          }
          mesh.position.set(0, 0, 0)
          mesh.rotation.set(0, 0, 0)
          mesh.scale.set(1, 1, 1)
          const center = mesh.geometry.boundingBox!.getCenter(new THREE.Vector3())
          const radial = new THREE.Vector3(center.x, center.y, 0)
          if (radial.lengthSq() > 1) radial.normalize()
          else radial.set(0, 0, 0)
          mesh.material = materialFor(name)
          parts.push({ mesh, name, center, radial, index: idx })
          motion.add(mesh, name)
        }
        if (!parts.length) return fail()
        for (const stage of stages) {
          for (const callout of stage.callouts) {
            const pattern = new RegExp(callout.pick)
            candidates.set(callout.id, parts.filter(part => pattern.test(part.name)))
          }
        }
        schedule()
      },
      undefined,
      fail,
    )

    // layout
    let width = 0
    let height = 0
    let wide = true
    let pixelRatio = 0
    let quality = 1
    let slowFrames = 0
    let samples = 0
    const axis = new THREE.Vector3()
    const camDir = new THREE.Vector3()
    const resize = () => {
      if (!sticky.clientWidth || !sticky.clientHeight) return
      if (width === sticky.clientWidth && height === sticky.clientHeight && pixelRatio === window.devicePixelRatio) return
      pixelRatio = window.devicePixelRatio
      width = sticky.clientWidth
      height = sticky.clientHeight
      wide = width / height > 1.05
      setIsWide(wide)
      try {
        renderer.resize(width, height, wide, quality)
      } catch {
        fail()
        return
      }
      for (const el of Object.values(labelRefs.current)) {
        if (el) delete el.dataset.w
      }
      camera.aspect = width / height
      if (wide) {
        axis.set(0.95, 0.31, 0).normalize()
        camDir.set(0.5, 0.42, 1).normalize()
      } else {
        axis.set(0.12, 1, 0).normalize()
        camDir.set(0.45, 0.62, 1).normalize()
      }
      root.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis)
      // leave room for the caption, left on desktop and bottom on phones
      if (wide) camera.setViewOffset(width, height, -width * 0.16, 0, width, height)
      else camera.setViewOffset(width, height, stages.some(s => s.callouts.some(c => c.column)) ? width * 0.16 : 0, height * (studio && height < 700 ? 0.2 : 0.15), width, height)
      camera.updateProjectionMatrix()
      onScroll()
      schedule()
    }
    const ro = new ResizeObserver(resize)
    ro.observe(sticky)
    window.addEventListener("resize", resize)

    const N = stages.length
    let target = 0
    let p = 0
    const onScroll = () => {
      const rect = section.getBoundingClientRect()
      const travel = rect.height - window.innerHeight
      target = travel > 0 ? clamp01(-rect.top / travel) : 0
    }
    onScroll()
    const reduced = studio && window.matchMedia("(prefers-reduced-motion: reduce)").matches
    if (!studio) p = target

    let visible = false
    let raf = 0
    function schedule() {
      if (!disposed && visible && parts.length && !raf) raf = requestAnimationFrame(frame)
    }
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (visible) {
        window.addEventListener("scroll", onScroll, { passive: true })
        onScroll()
        schedule()
      } else {
        window.removeEventListener("scroll", onScroll)
        cancelAnimationFrame(raf)
        raf = 0
      }
    })
    io.observe(sticky)

    const picked: Record<string, string> = {}
    const anchors = new Map<string, { x: number; y: number; start: number; dx: number; dy: number }>()
    const v = new THREE.Vector3()
    const look = new THREE.Vector3()
    const rimA = new THREE.Vector3()
    const rimB = new THREE.Vector3()
    const projected = new THREE.Vector3()
    let dist = initialDistance
    let last = performance.now()
    let firstFrame = true
    let lastStage = -1
    let columnWidth = 0
    const frame = (now: number) => {
      raf = 0
      if (!visible || !width || !height) return
      const elapsed = (now - last) / 1000
      // Limit the barely perceptible idle drift, keep active scrolling responsive.
      const idle = studio && !firstFrame && Math.abs(p - target) < 0.0001 && p * N < N - 1.35
      if (idle && elapsed < 1 / 26) {
        schedule()
        return
      }
      // Only score moving frames. Ignore intentional idle throttling, tab
      // restores and startup compilation. Downshift once to avoid oscillation.
      if (studio && quality === 1 && !firstFrame && !idle && elapsed < 0.25) {
        if (elapsed > 0.034) slowFrames++
        if (++samples === 30) {
          if (slowFrames >= 18) {
            quality = 0.72
            try {
              renderer.resize(width, height, wide, quality)
            } catch {
              fail()
              return
            }
          }
          samples = slowFrames = 0
        }
      }
      const dt = Math.min(0.05, elapsed)
      const snap = elapsed > 0.25 // tab was hidden or throttled, don't ease from stale state
      last = now
      if (studio) {
        const step = Math.min(0.14, dt * 6) / N
        const delta = (target - p) * (1 - Math.exp(-7.5 * dt))
        p += Math.max(-step, Math.min(step, delta))
      } else {
        p = snap ? target : p + (target - p) * Math.min(1, dt * 7)
      }
      // the last stretch of scroll holds on the final stage, so the motor is seen running before the page moves on
      const x = Math.min(N - 1, p * N)

      const s = Math.min(N - 1, Math.max(0, Math.floor(x + 0.4)))
      if (s !== lastStage) {
        if (lastStage >= 0) {
          for (const c of stages[lastStage].callouts) {
            const el = labelRefs.current[c.id]
            if (el) el.style.opacity = "0"
          }
        }
        anchors.clear()
        lastStage = s
        setStage(s)
      }

      const fovV = (camera.fov * Math.PI) / 180
      const { mid, len, across } = motion.update({
        parts, x, p, dt: reduced ? 0 : dt, N, now, pixelsPerUnit: canvas.height / (2 * Math.tan(fovV / 2)),
      })
      const fovH = 2 * Math.atan(Math.tan(fovV / 2) * camera.aspect)
      const compact = studio && !wide && height < 700
      const usable = wide ? wideFraction : compact ? 0.52 : 0.64
      const along = wide ? fovH * usable : fovV * usable
      const cross = wide ? fovV * 0.8 : fovH * 0.86
      const want = Math.max((len * 0.5 * 1.02) / Math.tan(along / 2), (across * 0.5 * 1.25) / Math.tan(cross / 2), minDistance)
      dist = (studio ? firstFrame : snap) ? want : dist + (want - dist) * Math.min(1, dt * 5)
      look.copy(axis).multiplyScalar(mid)
      camera.position.copy(look).addScaledVector(camDir, dist)
      camera.lookAt(look)

      try {
        renderer.render()
      } catch {
        fail()
        return
      }
      if (firstFrame) {
        firstFrame = false
        setStatus("ready")
        onReady?.()
      }
      schedule()

      // callouts follow whichever matching part currently faces the camera best
      const stacked: { el: HTMLDivElement; sy: number; cx: number; half: number; top?: number }[] = []
      for (const c of stages[s].callouts) {
        const el = labelRefs.current[c.id]
        if (!el) continue
        let best: Part | null = null
        let bestScore = -Infinity
        for (const part of candidates.get(c.id) ?? []) {
          v.copy(part.center)
          if (c.at === "top") v.z = part.mesh.geometry.boundingBox!.max.z
          if (c.at === "rim") v.addScaledVector(part.radial, 4)
          v.applyMatrix4(part.mesh.matrixWorld)
          const pr = projected.copy(v).project(camera)
          let score = c.side === "left" ? -pr.x : c.side === "up" ? pr.y : c.side === "down" ? -pr.y : pr.x
          if (part.name === picked[c.id]) score += 0.06
          // prefer the near side of the motor
          const depth = v.sub(look).dot(camDir)
          score += depth * 0.004
          if (score > bestScore) {
            bestScore = score
            best = part
          }
        }
        if (!best) {
          el.style.opacity = "0"
          continue
        }
        const switched = picked[c.id] !== best.name
        picked[c.id] = best.name
        v.copy(best.center)
        if (c.at === "top") v.z = best.mesh.geometry.boundingBox!.max.z
        v.applyMatrix4(best.mesh.matrixWorld)
        if (c.at === "rim" && best.radial.lengthSq() < 0.25) {
          // a part centred on the axis: put the dot on its outer surface, on the side the label goes
          const bb = best.mesh.geometry.boundingBox!
          const e = camera.matrixWorld.elements
          const side = !wide && c.column ? rimA.set(e[0], e[1], e[2])
            : c.side === "up" || c.side === "down" ? rimA.set(e[4], e[5], e[6]).multiplyScalar(c.side === "down" && wide ? -1 : 1) : rimA.set(e[0], e[1], e[2]).multiplyScalar(c.side === "left" ? -1 : 1)
          side.addScaledVector(axis, -side.dot(axis)).normalize()
          rimB.copy(camDir).addScaledVector(axis, -camDir.dot(axis)).normalize()
          v.addScaledVector(side.addScaledVector(rimB, 0.8).normalize(), ((bb.max.x - bb.min.x) / 2) * 0.985)
        }
        v.project(camera)
        let sx = (v.x * 0.5 + 0.5) * width
        let sy = (-v.y * 0.5 + 0.5) * height
        // Follow the mesh exactly except during a short handoff between
        // equivalent parts as they rotate past the camera.
        if (studio && !reduced) {
          const a = anchors.get(c.id) ?? { x: sx, y: sy, start: 0, dx: 0, dy: 0 }
          if (switched) {
            a.start = now
            a.dx = a.x - sx
            a.dy = a.y - sy
          }
          const remaining = 1 - ease(clamp01((now - a.start) / 180))
          sx += a.dx * remaining
          sy += a.dy * remaining
          a.x = sx
          a.y = sy
          anchors.set(c.id, a)
        }
        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`
        if (studio && wide) {
          // Keep long tags inside the viewport as the shaft approaches an edge.
          el.dataset.w ??= String(el.querySelector("[data-text]")?.clientWidth ?? 80)
          const tw = Number(el.dataset.w)
          const offset = c.side === "up" || c.side === "down" ? 0 : (c.side === "left" ? -tw - 52 : 52)
          const dx = Math.max(8 - sx - offset, Math.min(0, width - sx - offset - tw - 8))
          el.style.setProperty("--dx", dx.toFixed(1) + "px")
        }
        if (!wide && c.column) {
          // phones: every label starts at the same x, with a line running back to its part
          el.dataset.w ??= String(el.querySelector("[data-text]")?.clientWidth ?? 80)
          columnWidth = Math.max(columnWidth, Number(el.dataset.w))
          el.style.setProperty("--line", `${Math.max(12, width - 10 - columnWidth - sx).toFixed(1)}px`)
        }
        if (!wide && !c.column) {
          // phones: label sits above its dot, nudged sideways so it never leaves the screen
          el.dataset.w ??= String(el.querySelector("[data-text]")?.clientWidth ?? 80)
          const half = Number(el.dataset.w) / 2
          const cx = Math.min(width - half - 8, Math.max(half + 8, c.alignMobileLeft ? sx - half : sx))
          el.style.setProperty("--dx", `${(cx - sx).toFixed(1)}px`)
          stacked.push({ el, sy, cx, half })
        }
        // fully shown for most of the stage, with short fades at either end
        const settle = clamp01((x - (s - 0.4)) / 0.15) * clamp01((s + 0.6 - x) / 0.1)
        el.style.opacity = String(ease(settle))
      }
      // phones: every label sits above its dot, so lift any that would land on a neighbour
      stacked.sort((a, b) => b.sy - a.sy)
      for (let i = 0; i < stacked.length; i++) {
        const it = stacked[i]
        let top = it.sy - 28
        for (let moved = true; moved; ) {
          moved = false
          for (let j = 0; j < i; j++) {
            const o = stacked[j]
            if (Math.abs(o.cx - it.cx) < o.half + it.half + 6 && Math.abs(o.top! - top) < 26) {
              top = o.top! - 26
              moved = true
            }
          }
        }
        if (studio) top = Math.max(28, top)
        it.top = top
        it.el.style.setProperty("--len", `${(it.sy - top).toFixed(0)}px`)
      }
    }
    resize()

    return () => {
      disposed = true
      cancelAnimationFrame(raf)
      window.removeEventListener("scroll", onScroll)
      ro.disconnect()
      window.removeEventListener("resize", resize)
      io.disconnect()
      canvas.removeEventListener("webglcontextlost", fail)
      motion.dispose?.()
      parts.forEach((part) => {
        part.mesh.geometry.dispose()
        ;(part.mesh.material as THREE.Material).dispose()
      })
      renderer.dispose()
    }
  }, [modelUrl, stages, createMotion, materialFor, initialDistance, wideFraction, minDistance, failed, studio, onReady, onFailure])

  if (failed) {
    return (
      <div className="mx-auto max-w-4xl px-5 py-10">
        <div className="mb-6 flex items-center justify-between gap-4">
          <p role="status" className="text-sm text-foreground/70">The interactive assembly couldn’t load.</p>
          <button className="shrink-0 rounded-full border px-4 py-2 text-sm" onClick={() => setStatus("loading")}>Retry 3D</button>
        </div>
        <img src={fallbackImage}
          alt="Parts laid out before assembly" className="mb-8 w-full rounded-xl" />
        <div className="grid gap-6 sm:grid-cols-2">
          {stages.map(st => (
            <div key={st.id}>
              <h3 className="text-xl font-semibold">{st.title}</h3>
              <p className="mt-2 text-foreground/75">{st.body}</p>
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div ref={sectionRef} className="relative h-full">
      <div ref={stickyRef} data-studio={studio ? "" : undefined} className="sticky top-14 h-[calc(100svh-3.5rem)] overflow-hidden bg-black">
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden />

        {status !== "ready" && (
          <div className="absolute inset-0 flex items-center justify-center">
            <span className={cn(mono.className, "text-[11px] uppercase tracking-[0.08em] text-foreground/50")}>
              Loading the CAD
            </span>
          </div>
        )}

        {/* callouts */}
        <div className="pointer-events-none absolute inset-0">
          {stages.flatMap((st) =>
            st.callouts.map((c) => (
              <div
                key={c.id}
                ref={(el) => {
                  labelRefs.current[c.id] = el
                }}
                className="absolute left-0 top-0 opacity-0 will-change-transform"
              >
                <span className="absolute -left-[3px] -top-[3px] h-[7px] w-[7px] rounded-full bg-signal ring-2 ring-background/70" />
                <div
                  className={cn(
                    "absolute flex items-center",
                    !isWide && !c.column && "bottom-1 left-0 -translate-x-1/2 flex-col-reverse",
                    !isWide && c.column && "left-0 -top-[11px]",
                    isWide && c.side === "left" && "right-1 -top-[10px] flex-row-reverse",
                    isWide && c.side === "right" && "left-1 -top-[10px]",
                    isWide && c.side === "up" && "left-0 bottom-1 flex-col-reverse items-start",
                    isWide && c.side === "down" && "left-0 top-1 flex-col items-start",
                  )}
                >
                  <span
                    style={isWide ? undefined : c.column ? { width: "var(--line, 24px)" } : { height: "var(--len, 28px)" }}
                    className={cn("bg-signal/80", !isWide ? (c.column ? "h-px" : "w-px") : c.side === "up" || c.side === "down" ? "h-7 w-px md:h-12" : "h-px w-6 md:w-12")}
                  />
                  <span
                    data-text
                    style={(!isWide && !c.column) || (isWide && studio) ? { transform: "translateX(var(--dx, 0px))" } : undefined}
                    className={cn(
                      mono.className,
                      "whitespace-nowrap rounded bg-background/75 px-2 py-1 text-[10px] uppercase tracking-[0.06em] text-foreground backdrop-blur md:text-[11px]",
                    )}
                  >
                    {c.label}
                  </span>
                </div>
              </div>
            )),
          )}
        </div>

        {/* stage captions: beside the model on wide screens, under it on tall ones */}
        <div
          className={cn(
            "pointer-events-none absolute",
            isWide ? "inset-y-0 left-0 flex w-[36%] max-w-[440px] items-center p-8" : "inset-x-0 bottom-0 p-4 sm:p-8",
          )}
        >
          <div className={cn("relative w-full", isWide ? "min-h-[320px]" : "min-h-[190px]")}>
            {stages.map((st, i) => (
              <div
                key={st.id}
                className={cn(
                  "absolute inset-x-0 transition-all duration-500",
                  isWide ? "top-1/2" : "bottom-0",
                  i === stage ? "opacity-100" : "opacity-0",
                  isWide ? (i === stage ? "-translate-y-1/2" : "-translate-y-[45%]") : i === stage ? "translate-y-0" : "translate-y-3",
                )}
                aria-hidden={i !== stage}
              >
                <div className={cn(!isWide && "rounded-2xl bg-background/80 p-4 backdrop-blur")}>
                  <div className={cn(mono.className, "flex items-baseline gap-3 text-[11px] uppercase tracking-[0.08em]")}>
                    <span className="text-signal">
                      {String(i + 1).padStart(2, "0")} / {String(stages.length).padStart(2, "0")}
                    </span>
                    <span className="text-foreground/55">{st.kicker}</span>
                  </div>
                  <h3 className={cn("mt-2 font-semibold tracking-[-0.03em]", isWide ? "text-4xl leading-[1.02]" : "text-2xl sm:text-3xl")}>{st.title}</h3>
                  <p className={cn("leading-relaxed text-foreground/75", isWide ? "mt-4 text-base" : "mt-2 text-sm sm:text-base")}>{st.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* progress ticks */}
        <div className="absolute right-3 top-1/2 hidden -translate-y-1/2 flex-col gap-2 md:flex">
          {stages.map((st, i) => (
            <span
              key={st.id}
              className={cn("h-6 w-px transition-colors duration-300", i === stage ? "bg-signal" : "bg-foreground/20")}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
