"use client"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Eye, EyeOff, RotateCw, ZoomIn, RotateCcw, AlertTriangle } from "lucide-react"
import { trackEvent } from "@/lib/analytics"
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js"
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js"
import * as THREE from "three"
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js"

// The same studio preset previously supplied by Drei.
const STUDIO = "https://raw.githack.com/pmndrs/drei-assets/456060a26bbeb8fdf79326f224b6d99b8bcce736/hdri/studio_small_03_1k.hdr"

// Fallback component for when 3D fails to load
function ModelViewerFallback({ modelUrl, projectSlug }: { modelUrl: string; projectSlug?: string }) {
  const handleDownload = () => {
    if (projectSlug) {
      trackEvent.modelView(projectSlug, modelUrl)
    }
    window.open(modelUrl, "_blank")
  }

  return (
    <div className="w-full aspect-video rounded-lg border bg-card flex flex-col items-center justify-center p-8 text-center">
      <AlertTriangle className="h-12 w-12 text-muted-foreground mb-4" />
      <h3 className="text-lg font-medium mb-2">3D Viewer Unavailable</h3>
      <p className="text-muted-foreground mb-4 max-w-md">
        The 3D model viewer couldn't load in your browser. You can still download the model file to view it in your
        preferred 3D software.
      </p>
      <Button onClick={handleDownload} className="gap-2">
        <ZoomIn className="h-4 w-4" />
        Download 3D Model
      </Button>
    </div>
  )
}

interface ModelViewerProps {
  modelUrl: string
  projectSlug?: string
}

export default function ModelViewer({ modelUrl, projectSlug }: ModelViewerProps) {
  const [wireframe, setWireframe] = useState(false)
  const [autoRotate, setAutoRotate] = useState(true)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading")
  const viewer = useRef<{
    controls: OrbitControls
    material: THREE.MeshStandardMaterial
    schedule: () => void
  } | null>(null)
  const failed = status === "failed"

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || failed) return
    const controller = new AbortController()
    const { signal } = controller
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true })
    } catch {
      setStatus("failed")
      return
    }
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 2000)
    camera.position.z = 12.5
    const controls = new OrbitControls(camera, canvas)
    controls.enableDamping = true
    controls.minDistance = 2.5
    controls.maxDistance = 50
    controls.autoRotateSpeed = 1
    if (window.matchMedia("(pointer: coarse)").matches) {
      controls.touches = { ONE: -1 as THREE.TOUCH, TWO: THREE.TOUCH.DOLLY_ROTATE }
      canvas.style.touchAction = "pan-y"
    }
    const spot = new THREE.SpotLight(0xffffff, 1, 0, 0.15, 1)
    spot.position.set(10, 10, 10)
    const point = new THREE.PointLight(0xffffff, 0.5)
    point.position.set(-10, -10, -10)
    scene.add(new THREE.AmbientLight(0xffffff, 0.5), spot, point)
    const material = new THREE.MeshStandardMaterial({
      color: 0x3f88c5, side: THREE.DoubleSide, flatShading: true, metalness: 0.15, roughness: 0.55,
    })
    let geometry: THREE.BufferGeometry | undefined
    let raf = 0
    let visible = false
    let started = false
    let last = performance.now()
    function schedule() {
      if (visible && geometry && !raf && !signal.aborted) raf = requestAnimationFrame(render)
    }
    function render(now: number) {
      raf = 0
      controls.update(Math.min((now - last) / 1000, 0.1))
      last = now
      renderer.render(scene, camera)
      if (controls.autoRotate) schedule()
    }
    viewer.current = { controls, material, schedule }
    controls.addEventListener("change", schedule)
    const fail = () => {
      if (!signal.aborted) setStatus("failed")
    }
    canvas.addEventListener("webglcontextlost", fail)
    async function load() {
      if (projectSlug) trackEvent.modelView(projectSlug, modelUrl)
      new RGBELoader().load(STUDIO, texture => {
        if (signal.aborted) return texture.dispose()
        texture.mapping = THREE.EquirectangularReflectionMapping
        scene.environment = texture
        schedule()
      }, undefined, () => {
        if (!signal.aborted) {
          scene.add(new THREE.HemisphereLight(0xffffff, 0x777777, 2))
          schedule()
        }
      })
      const response = await fetch(`/api/model-proxy?url=${encodeURIComponent(modelUrl)}`, { signal })
      if (!response.ok) return fail()
      const bytes = await response.arrayBuffer()
      if (signal.aborted) return
      geometry = new STLLoader().parse(bytes)
      geometry.center()
      geometry.computeBoundingSphere()
      const radius = geometry.boundingSphere?.radius
      if (!radius || !Number.isFinite(radius)) return fail()
      const mesh = new THREE.Mesh(geometry, material)
      mesh.scale.setScalar(5 / radius)
      scene.add(mesh)
      setStatus("ready")
      schedule()
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (!visible) {
        cancelAnimationFrame(raf)
        raf = 0
        return
      }
      if (!started) {
        started = true
        load().catch(fail)
      }
      schedule()
    })
    observer.observe(canvas)
    const resize = new ResizeObserver(() => {
      const { clientWidth: width, clientHeight: height } = canvas
      if (!width || !height) return
      renderer.setDrawingBufferSize(width, height, Math.min(window.devicePixelRatio, 2))
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      schedule()
    })
    resize.observe(canvas)
    return () => {
      controller.abort()
      viewer.current = null
      cancelAnimationFrame(raf)
      observer.disconnect()
      resize.disconnect()
      canvas.removeEventListener("webglcontextlost", fail)
      controls.removeEventListener("change", schedule)
      controls.dispose()
      geometry?.dispose()
      material.dispose()
      scene.environment?.dispose()
      renderer.dispose()
    }
  }, [modelUrl, projectSlug, failed])

  useEffect(() => {
    const current = viewer.current
    if (!current) return
    current.controls.autoRotate = autoRotate
    current.material.color.set(wireframe ? 0xffffff : 0x3f88c5)
    current.material.wireframe = wireframe
    current.material.flatShading = !wireframe
    current.material.needsUpdate = true
    current.schedule()
  }, [autoRotate, wireframe, modelUrl, projectSlug])

  if (failed) return <ModelViewerFallback modelUrl={modelUrl} projectSlug={projectSlug} />

  return (
    <div className="flex flex-col">
      <div className="w-full aspect-video rounded-lg overflow-hidden border bg-[#111111] relative">
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-label="Interactive 3D model" />
        {status === "loading" && (
          <div role="status" className="absolute inset-0 grid place-items-center text-sm text-white">Loading 3D model…</div>
        )}

        {/* Overlay instructions */}
        <div className="absolute bottom-2 left-2 right-2 flex justify-center pointer-events-none">
          <div className="bg-black/50 text-white text-xs px-3 py-1 rounded-full backdrop-blur-sm">
            <span className="pointer-coarse:hidden">Drag to rotate • Scroll to zoom • Shift+drag to pan</span>
            <span className="hidden pointer-coarse:inline">Use two fingers to rotate and zoom</span>
          </div>
        </div>
      </div>

      <div className="flex justify-center gap-2 mt-4 flex-wrap">
        <Button variant="outline" size="sm" className="flex items-center gap-1 bg-transparent" onClick={() => viewer.current?.controls.reset()}>
          <RotateCw className="h-4 w-4" />
          <span>Reset View</span>
        </Button>

        <Button
          variant="outline"
          size="sm"
          className="flex items-center gap-1 bg-transparent"
          onClick={() => setAutoRotate(!autoRotate)}
        >
          {autoRotate ? (
            <>
              <RotateCcw className="h-4 w-4" />
              <span>Stop Rotation</span>
            </>
          ) : (
            <>
              <RotateCcw className="h-4 w-4" />
              <span>Auto Rotate</span>
            </>
          )}
        </Button>

        <Button
          variant="outline"
          size="sm"
          className="flex items-center gap-1 bg-transparent"
          onClick={() => setWireframe(!wireframe)}
        >
          {wireframe ? (
            <>
              <EyeOff className="h-4 w-4" />
              <span>Hide Wireframe</span>
            </>
          ) : (
            <>
              <Eye className="h-4 w-4" />
              <span>Show Wireframe</span>
            </>
          )}
        </Button>

        <Button
          variant="outline"
          size="sm"
          className="flex items-center gap-1 bg-transparent"
          onClick={() => window.open(modelUrl, "_blank")}
        >
          <ZoomIn className="h-4 w-4" />
          <span>Download Model</span>
        </Button>
      </div>
    </div>
  )
}
