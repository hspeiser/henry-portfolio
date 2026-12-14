"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import * as THREE from "three"
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js"
import { Pause, Play, RotateCcw } from "lucide-react"
import { cn } from "@/lib/utils"
import { mono } from "@/components/notebook"
import { PosterCover, useVideoReady } from "@/components/video-poster"
import { trackEvent } from "@/lib/analytics"
import { AIGP_ASSETS, AIGP_SLUG } from "@/lib/aigp"
import course from "@/lib/aigp-course.json"

// A replay of the VQ2 course built from the real data. Gate poses are the corrected runtime map,
// the airplanes and station pillars are the obstacle survey, and each line is the drone's own
// position estimate from a protected champion lap, one point per 30 Hz control step.
// The onboard video is the record lap's camera, lined up with the same control steps.

type Lap = { time: number; official: boolean; date: string; label: string; t0: number; xyz: number[]; splits: number[] }
const LAPS = course.laps as Lap[]
const GATES = course.gates as { p: number[]; yaw: number }[]
const STEP_AT = course.onboard.stepAt // video seconds at which step 0 of the record lap is shown
const RECORD = LAPS[LAPS.length - 1]
const END = Math.max(...LAPS.map((l) => l.time)) + 1.2
const START = -0.6

export const LAP_COLORS = ["#a3a19b", "#e8c14a", "#5b9dff", "#ff4a2e"]

// NED metres to three.js: x = east, y = up, z = south
const toV = (n: number, e: number, d: number) => new THREE.Vector3(e, -d, -n)
const FLOOR = -2.6

function lapPoint(lap: Lap, t: number, out = new THREE.Vector3()) {
  const n = lap.xyz.length / 3
  const f = Math.min(n - 1, Math.max(0, (t - lap.t0) * 30))
  const i = Math.floor(f)
  const j = Math.min(n - 1, i + 1)
  const a = f - i
  const x = lap.xyz
  return out.set(
    x[i * 3 + 1] * (1 - a) + x[j * 3 + 1] * a,
    -(x[i * 3 + 2] * (1 - a) + x[j * 3 + 2] * a),
    -(x[i * 3] * (1 - a) + x[j * 3] * a),
  )
}

function lapSpeed(lap: Lap, t: number) {
  const a = lapPoint(lap, t - 0.15)
  const b = lapPoint(lap, t + 0.15)
  return a.distanceTo(b) / 0.3
}

function gatesPassed(lap: Lap, t: number) {
  if (t >= lap.time) return 17
  let g = 0
  for (const s of lap.splits) if (s <= t) g++
  return Math.min(16, g)
}

function label(text: string, color: string, size = 46) {
  const c = document.createElement("canvas")
  c.width = 128
  c.height = 64
  const g = c.getContext("2d")!
  g.font = `600 ${size}px ui-monospace, Menlo, monospace`
  g.textAlign = "center"
  g.textBaseline = "middle"
  g.fillStyle = color
  g.fillText(text, 64, 34)
  const tex = new THREE.CanvasTexture(c)
  tex.anisotropy = 4
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }))
  s.scale.set(5.2, 2.6, 1)
  return s
}

const fmt = (t: number) => (t < 0 ? "0.00" : t.toFixed(2))

export default function CourseReplay() {
  const wrap = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const ready = useVideoReady(videoRef)
  const clock = useRef(START)
  const playingRef = useRef(false)
  const followRef = useRef(false)
  const invalidate = useRef<() => void>(() => {})
  const [visible, setVisible] = useState(false)
  const [failed, setFailed] = useState(false)
  const shownRef = useRef<boolean[]>(LAPS.map(() => true))
  const [t, setT] = useState(START)
  const [playing, setPlaying] = useState(false)
  const [follow, setFollow] = useState(false)
  const [shown, setShown] = useState<boolean[]>(LAPS.map(() => true))
  const started = useRef(false)

  useEffect(() => {
    followRef.current = follow
    invalidate.current()
  }, [follow])
  useEffect(() => {
    shownRef.current = shown
    invalidate.current()
  }, [shown])

  useEffect(() => {
    const canvas = canvasRef.current
    const host = wrap.current
    if (!canvas || !host) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
    } catch {
      setFailed(true)
      return
    }
    const onLost = () => setFailed(true)
    canvas.addEventListener("webglcontextlost", onLost)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    const scene = new THREE.Scene()
    scene.fog = new THREE.Fog(0x151514, 200, 480)
    const camera = new THREE.PerspectiveCamera(36, 1, 0.5, 1200)
    const center = toV(96, -2, 0)
    // wide screens look across the course, tall ones look straight up it
    const tall = host.clientHeight > host.clientWidth
    const home = center.clone().add(tall ? new THREE.Vector3(-6, 250, 110) : new THREE.Vector3(-118, 150, 132))
    camera.position.copy(home)
    camera.lookAt(center)

    const coarse = window.matchMedia("(pointer: coarse)").matches
    const controls = new OrbitControls(camera, canvas)
    controls.target.copy(center)
    controls.enableDamping = true
    controls.maxPolarAngle = Math.PI * 0.47
    controls.minDistance = 20
    controls.maxDistance = 360
    controls.enablePan = !coarse
    // on phones a single finger has to keep scrolling the page, so orbit needs two
    if (coarse) {
      controls.touches = { ONE: -1 as unknown as THREE.TOUCH, TWO: THREE.TOUCH.DOLLY_ROTATE }
      // OrbitControls sets touch-action: none, which stops the page from scrolling over the canvas
      canvas.style.touchAction = "pan-y"
    }
    controls.addEventListener("start", () => setFollow(false))

    scene.add(new THREE.AmbientLight(0xffffff, 0.9))
    const sun = new THREE.DirectionalLight(0xffffff, 1.4)
    sun.position.set(-60, 120, 40)
    scene.add(sun)

    // floor grid, 5 m squares
    const grid = new THREE.GridHelper(400, 80, 0x3a3a37, 0x262624)
    grid.position.set(center.x, FLOOR, center.z)
    scene.add(grid)

    // gates: 2.72 m square frame with a 1.5 m hole
    const gateMat = new THREE.MeshStandardMaterial({ color: 0xf3efe6, roughness: 0.6, emissive: 0x2a2620 })
    const shape = new THREE.Shape()
    shape.moveTo(-1.36, -1.36).lineTo(1.36, -1.36).lineTo(1.36, 1.36).lineTo(-1.36, 1.36).lineTo(-1.36, -1.36)
    const hole = new THREE.Path()
    hole.moveTo(-0.75, -0.75).lineTo(-0.75, 0.75).lineTo(0.75, 0.75).lineTo(0.75, -0.75).lineTo(-0.75, -0.75)
    shape.holes.push(hole)
    const gateGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.26, bevelEnabled: false })
    gateGeo.translate(0, 0, -0.13)
    GATES.forEach((g, i) => {
      const m = new THREE.Mesh(gateGeo, gateMat)
      m.position.copy(toV(g.p[0], g.p[1], g.p[2]))
      m.rotation.y = THREE.MathUtils.degToRad(90 - g.yaw)
      scene.add(m)
      const s = label(String(i), "#f1f0ec")
      s.position.copy(m.position).add(new THREE.Vector3(0, 3.4, 0))
      scene.add(s)
    })

    // parked jets and the station pillars
    const jetMat = new THREE.MeshStandardMaterial({ color: 0x2c2c2a, roughness: 0.9 })
    const jetGeo = new THREE.CylinderGeometry(4, 4, 0.5, 28)
    for (const a of course.airplanes as number[][]) {
      const m = new THREE.Mesh(jetGeo, jetMat)
      m.position.copy(toV(a[0], a[1], 0)).setY(FLOOR + 0.25)
      scene.add(m)
    }
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x3a3a37, roughness: 0.8, transparent: true, opacity: 0.55 })
    const pillarGeo = new THREE.BoxGeometry(0.8, 9, 0.8)
    for (const p of course.pillars as number[][]) {
      const m = new THREE.Mesh(pillarGeo, pillarMat)
      m.position.copy(toV(p[0], p[1], 0)).setY(FLOOR + 4.5)
      scene.add(m)
    }

    // spawn pad
    const pad = new THREE.Mesh(new THREE.CircleGeometry(1.4, 32), new THREE.MeshBasicMaterial({ color: 0x5a5a55 }))
    pad.rotation.x = -Math.PI / 2
    pad.position.set(0, FLOOR + 0.02, 0)
    scene.add(pad)

    // laps: a faint full path, a bright trail and a dot
    const laps = LAPS.map((lap, li) => {
      const color = new THREE.Color(LAP_COLORS[li])
      const pts: THREE.Vector3[] = []
      for (let i = 0; i < lap.xyz.length; i += 3) pts.push(toV(lap.xyz[i], lap.xyz[i + 1], lap.xyz[i + 2]))
      const isRecord = li === LAPS.length - 1
      const full = isRecord
        ? new THREE.Mesh(
            new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.filter((_, k) => k % 3 === 0)), 900, 0.18, 6, false),
            new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45 }),
          )
        : new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.22 }))
      scene.add(full)
      const trailN = 60
      const trailGeo = new THREE.BufferGeometry()
      trailGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(trailN * 3), 3).setUsage(THREE.DynamicDrawUsage))
      const trail = new THREE.Line(trailGeo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.95 }))
      // The trail moves around the entire course, beyond its first frame's bounding sphere.
      trail.frustumCulled = false
      scene.add(trail)
      const dot = new THREE.Mesh(new THREE.SphereGeometry(isRecord ? 1.2 : 0.95, 18, 12), new THREE.MeshBasicMaterial({ color }))
      scene.add(dot)
      const halo = new THREE.Mesh(
        new THREE.SphereGeometry(2.4, 18, 12),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.18, depthWrite: false }),
      )
      dot.add(halo)
      return { lap, full, trail, trailN, dot, lastTime: NaN }
    })

    let inView = false
    let raf = 0
    let last = performance.now()
    const schedule = () => {
      if (inView && !raf) raf = requestAnimationFrame(frame)
    }
    invalidate.current = schedule
    controls.addEventListener("change", schedule)
    const resize = () => {
      const w = host.clientWidth
      const h = host.clientHeight
      if (!w || !h) return
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      schedule()
    }
    const ro = new ResizeObserver(resize)
    ro.observe(host)
    resize()

    const video = videoRef.current
    const io = new IntersectionObserver(
      ([e]) => {
        inView = e.isIntersecting
        setVisible(inView)
        if (inView) {
          last = performance.now()
          schedule()
        } else {
          cancelAnimationFrame(raf)
          raf = 0
          video?.pause()
        }
        if (inView && !started.current && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
          started.current = true
          playingRef.current = true
          setPlaying(true)
        }
      },
      { threshold: 0.35 },
    )
    io.observe(host.parentElement ?? host)

    const chase = new THREE.Vector3()
    const trailPoint = new THREE.Vector3()
    const recordPoint = new THREE.Vector3()
    const direction = new THREE.Vector3()
    let uiTick = 0
    const frame = (now: number) => {
      raf = 0
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      if (!inView) return
      const v = videoRef.current
      if (playingRef.current) {
        // the onboard video is the master clock while it covers the lap
        if (v && !v.paused && !v.seeking && v.currentTime > 0.05 && v.currentTime < v.duration - 0.05) {
          clock.current = RECORD.t0 + (v.currentTime - STEP_AT)
        } else {
          clock.current += dt
        }
        if (clock.current > END) {
          clock.current = START
          if (v) v.currentTime = Math.max(0, STEP_AT + START - RECORD.t0)
        }
      }
      const tc = clock.current
      laps.forEach((L, li) => {
        const on = shownRef.current[li]
        L.full.visible = on
        L.trail.visible = on
        L.dot.visible = on
        if (!on) return
        const time = Math.min(tc, L.lap.time)
        if (time === L.lastTime) return
        L.lastTime = time
        lapPoint(L.lap, time, L.dot.position)
        const arr = L.trail.geometry.attributes.position.array as Float32Array
        for (let k = 0; k < L.trailN; k++) {
          const q = lapPoint(L.lap, time - (L.trailN - 1 - k) * 0.025, trailPoint)
          arr[k * 3] = q.x
          arr[k * 3 + 1] = q.y
          arr[k * 3 + 2] = q.z
        }
        L.trail.geometry.attributes.position.needsUpdate = true
      })
      if (followRef.current) {
        const p = lapPoint(RECORD, Math.min(tc, RECORD.time), recordPoint)
        const dir = lapPoint(RECORD, Math.min(tc, RECORD.time) + 0.6, direction).sub(p).setY(0)
        if (dir.lengthSq() < 1e-4) dir.set(0, 0, -1)
        dir.normalize()
        chase.copy(p).addScaledVector(dir, -16)
        chase.y += 9
        camera.position.lerp(chase, 1 - Math.pow(0.02, dt))
        controls.target.lerp(p, 1 - Math.pow(0.001, dt))
      }
      controls.update()
      renderer.render(scene, camera)
      if (++uiTick % 3 === 0 || !playingRef.current) setT(tc)
      if (playingRef.current) schedule()
    }

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      invalidate.current = () => {}
      controls.removeEventListener("change", schedule)
      canvas.removeEventListener("webglcontextlost", onLost)
      controls.dispose()
      renderer.dispose()
      scene.traverse((o) => {
        const m = o as THREE.Mesh
        if (o instanceof THREE.Sprite) o.material.map?.dispose()
        m.geometry?.dispose?.()
        const mat = m.material as THREE.Material | THREE.Material[] | undefined
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose())
        else mat?.dispose?.()
      })
    }
  }, [failed])

  // keep the video on the same clock when the replay is played, paused or scrubbed
  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    invalidate.current()
    if (playing && visible) {
      const vt = STEP_AT + (clock.current - RECORD.t0)
      if (vt >= 0 && vt < (v.duration || 99)) {
        if (Math.abs(v.currentTime - vt) > 0.2) v.currentTime = vt
        v.play().catch(() => {})
      }
    } else v.pause()
  }, [playing, visible])

  const seek = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const tt = START + ((e.clientX - r.left) / r.width) * (END - START)
    clock.current = tt
    setT(tt)
    invalidate.current()
    const v = videoRef.current
    if (v) {
      const vt = STEP_AT + (tt - RECORD.t0)
      v.currentTime = Math.max(0, Math.min((v.duration || 40) - 0.1, vt))
      if (visible && playingRef.current && vt < (v.duration || 40)) v.play().catch(() => {})
    }
  }

  const toggle = () => {
    playingRef.current = !playingRef.current
    setPlaying(playingRef.current)
    if (playingRef.current) trackEvent.videoPlay(AIGP_SLUG, "course-replay")
  }

  const restart = () => {
    clock.current = START
    setT(START)
    invalidate.current()
    const v = videoRef.current
    if (v) v.currentTime = 0
    playingRef.current = true
    setPlaying(true)
  }

  const rec = useMemo(() => ({ gates: gatesPassed(RECORD, t), speed: lapSpeed(RECORD, Math.min(t, RECORD.time)) }), [t])
  const btn = "flex h-9 items-center justify-center gap-1.5 rounded-full bg-background/80 px-3 text-xs backdrop-blur transition-colors hover:text-signal"

  if (failed) {
    return (
      <video controls playsInline className="aspect-video w-full rounded-2xl bg-black"
        aria-label="Record lap onboard video" src={`${AIGP_ASSETS}/video/onboard-record.mp4`}
        poster={`${AIGP_ASSETS}/video/onboard-record.jpg`} />
    )
  }

  return (
    <figure>
      <div className="overflow-hidden rounded-2xl bg-card">
        <div className="grid lg:grid-cols-[minmax(0,1fr)_380px]">
          <div ref={wrap} className="relative aspect-[4/5] w-full sm:aspect-[16/10] lg:aspect-auto lg:min-h-[520px]">
            <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-label="3D replay of four champion laps of the VQ2 course" />
            <div className="pointer-events-none absolute left-3 top-3 rounded-xl bg-background/80 px-3 py-2 backdrop-blur md:left-4 md:top-4">
              <div className={cn(mono.className, "text-[10px] uppercase tracking-[0.08em] text-foreground/55")}>Race clock</div>
              <div className={cn(mono.className, "text-3xl tabular-nums leading-none md:text-4xl")}>
                {fmt(Math.min(t, END))}
                <span className="ml-1 text-xs text-foreground/55">s</span>
              </div>
            </div>
            <div className="absolute bottom-3 left-3 flex gap-2 md:bottom-4 md:left-4">
              <button type="button" onClick={toggle} aria-label={playing ? "Pause" : "Play"} className={btn}>
                {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              </button>
              <button type="button" onClick={restart} aria-label="Restart" className={btn}>
                <RotateCcw className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => setFollow((f) => !f)} className={cn(btn, follow && "text-signal")}>
                {follow ? "Following record" : "Follow record"}
              </button>
            </div>
          </div>
          <div className="flex flex-col border-t border-foreground/10 lg:border-l lg:border-t-0">
            <div className="relative bg-black">
              <video
                ref={videoRef}
                src={`${AIGP_ASSETS}/video/onboard-record.mp4`}
                poster={`${AIGP_ASSETS}/video/onboard-record.jpg`}
                muted
                playsInline
                preload="none"
                className="aspect-video w-full object-cover"
              />
              <PosterCover src={`${AIGP_ASSETS}/video/onboard-record.jpg`} ready={ready} />
              <div className={cn(mono.className, "pointer-events-none absolute left-2 top-2 rounded-md bg-background/80 px-2 py-1 text-[10px] uppercase tracking-[0.08em] backdrop-blur")}>
                Onboard · record lap
              </div>
            </div>
            <div className="grid grid-cols-2 gap-x-4 px-4 pt-3">
              <div>
                <div className={cn(mono.className, "text-[10px] uppercase tracking-[0.08em] text-foreground/55")}>Gates</div>
                <div className={cn(mono.className, "text-2xl tabular-nums")}>{rec.gates} / 17</div>
              </div>
              <div>
                <div className={cn(mono.className, "text-[10px] uppercase tracking-[0.08em] text-foreground/55")}>Speed</div>
                <div className={cn(mono.className, "text-2xl tabular-nums")}>
                  {t < RECORD.time ? rec.speed.toFixed(1) : "0.0"}
                  <span className="ml-1 text-xs text-foreground/55">m/s</span>
                </div>
              </div>
            </div>
            <ul className="space-y-1 px-4 py-3">
              {LAPS.map((lap, i) => {
                const done = t >= lap.time
                return (
                  <li key={i}>
                    <button
                      type="button"
                      onClick={() => setShown((s) => s.map((x, j) => (j === i ? !x : x)))}
                      className={cn("flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-foreground/5", !shown[i] && "opacity-40")}
                    >
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: LAP_COLORS[i] }} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm leading-tight">{lap.label}</span>
                        <span className={cn(mono.className, "block text-[10px] uppercase tracking-[0.06em] text-foreground/50")}>
                          {lap.date} · {lap.official ? "official time" : "drone's clock"}
                        </span>
                      </span>
                      <span className={cn(mono.className, "text-sm tabular-nums", done ? "text-foreground" : "text-foreground/45")}>
                        {done ? lap.time.toFixed(2) : `${gatesPassed(lap, t)}/17`}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
        <div className="px-3 pb-3 md:px-5 md:pb-4">
          <div className="relative h-6 cursor-pointer touch-none" onPointerDown={seek}>
            <div className="absolute inset-x-0 top-1/2 h-px bg-foreground/20" />
            {RECORD.splits.slice(0, -1).map((s, i) => (
              <div key={i} className="absolute top-1/2 h-2 w-px -translate-y-1/2 bg-foreground/30" style={{ left: `${((s - START) / (END - START)) * 100}%` }} />
            ))}
            <div className="absolute top-0 h-full w-[2px] bg-signal" style={{ left: `${((Math.min(t, END) - START) / (END - START)) * 100}%` }} />
          </div>
          <div className={cn(mono.className, "flex justify-between text-[10px] uppercase tracking-[0.08em] text-foreground/50")}>
            <span>Start</span>
            <span className="hidden sm:inline">Ticks are the record lap&apos;s gates · drag to scrub</span>
            <span>{END.toFixed(0)} s</span>
          </div>
        </div>
      </div>
    </figure>
  )
}
