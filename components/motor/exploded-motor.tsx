"use client"

import { useEffect, useRef, useState } from "react"
import * as THREE from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js"
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js"
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js"
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js"
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js"
import { cn } from "@/lib/utils"
import { mono } from "@/components/notebook"
import type { ExplodeStage } from "@/lib/motor"

// Scroll driven exploded view. The motor axis is local +Z in millimetres,
// every part is its own mesh, and each stage adds one more offset on top.

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const ease = (t: number) => t * t * (3 - 2 * t)

const ROTOR = /^(shaft|faceplate|backiron|mag_|p66|p67|p68|screwface|screwhub)/
const NORTH = new THREE.Color(0xff3b1f)
const SOUTH = new THREE.Color(0x2f6bff)

type Part = {
  mesh: THREE.Mesh
  name: string
  center: THREE.Vector3
  radial: THREE.Vector3
  index: number
}

// Same colours and finishes as the path traced reference scene.
function materialFor(name: string) {
  const metal = (color: number, roughness: number) => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness })
  const coated = (color: number, metalness: number, roughness: number, clearcoat: number) =>
    new THREE.MeshPhysicalMaterial({ color, metalness, roughness, clearcoat, clearcoatRoughness: 0.15 })
  if (name.startsWith("lam_")) return dim(coated(0x0b7468, 0.1, 0.58, 0.12), 0.5) // the teal varnish over steel
  if (name.startsWith("coil_")) return wireMaterial(coated(0xc46a28, 1, 0.3, 0.3))
  if (name.startsWith("mag_")) return new THREE.MeshStandardMaterial({ color: 0xc9c6c0, metalness: 1, roughness: 0.2 })
  if (name === "backiron") return metal(0x8e8b85, 0.36)
  if (name === "faceplate") return metal(0xc4beb4, 0.3)
  if (name === "mount") return metal(0xc4beb4, 0.28)
  if (name === "shaft") return metal(0xcfd0d2, 0.14)
  if (name === "p66") return metal(0xb9b6b0, 0.28)
  if (name === "p67") return metal(0xd8dade, 0.2)
  if (name.startsWith("bearing")) return metal(0xc4c4c6, 0.18)
  if (name.startsWith("screw")) return dim(metal(0x121214, 0.4), 0.6)
  if (name === "enc_pcb") return coated(0x17603a, 0, 0.45, 0.4)
  if (name === "enc_cover") return new THREE.MeshStandardMaterial({ color: 0xbfc2c6, metalness: 0, roughness: 0.6 })
  return dim(new THREE.MeshStandardMaterial({ color: 0x0c0c0d, metalness: 0, roughness: 0.6 }), 0.45)
}

// how much of the studio a finish picks up; kept so the hide-inside-the-can dimming can scale it
function dim<T extends THREE.MeshStandardMaterial>(m: T, k: number): T {
  m.userData.env = k
  m.envMapIntensity = k
  return m
}

// Copper with the wire layers showing. The layers stack outward from the motor axis, so the
// ridges are a function of distance from it: one round ridge per wire diameter, with the valleys
// between wires darker. Done in the shader because the CAD coil is a plain solid.
function wireMaterial<T extends THREE.MeshStandardMaterial>(m: T): T {
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWirePos;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvWirePos = position;")
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWirePos;")
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        {
          float r = length(vWirePos.xy);
          float ph = r * 3.14159265 / 0.78;
          float h = abs(sin(ph));
          // fade the ridges out where they get smaller than a pixel, so they never shimmer
          float keep = 1.0 - smoothstep(0.35, 0.9, fwidth(ph));
          vec2 dH = vec2(dFdx(h), dFdy(h)) * 0.9 * keep;
          vec3 sx = dFdx(-vViewPosition);
          vec3 sy = dFdy(-vViewPosition);
          vec3 r1 = cross(sy, normal);
          vec3 r2 = cross(normal, sx);
          float det = dot(sx, r1);
          vec3 grad = sign(det) * (dH.x * r1 + dH.y * r2);
          normal = normalize(abs(det) * normal - grad * 0.55);
          diffuseColor.rgb *= mix(1.0, 0.45 + 0.55 * smoothstep(0.0, 0.5, h), keep);
        }`,
      )
  }
  return m
}

// A dark studio: one big key light, a warm strip and a cool rim. Everything else is black,
// so the metal picks up long highlights that fall off to nothing as the motor turns.
function studioEnvironment(pmrem: THREE.PMREMGenerator) {
  const studio = new THREE.Scene()
  studio.background = new THREE.Color(0x101010)
  const panel = (w: number, h: number, color: number, power: number, pos: [number, number, number]) => {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide, toneMapped: false })
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat)
    mesh.position.set(...pos)
    mesh.lookAt(0, 0, 0)
    studio.add(mesh)
  }
  panel(16, 12, 0xffffff, 5, [6, 7, 9]) // key, up and to the right of the camera
  panel(10, 10, 0xfff3e4, 1.6, [-3, 1, 12]) // soft fill from the camera side
  panel(3, 18, 0xfff0dc, 5, [-11, 2, 2]) // warm strip on the left
  panel(20, 3, 0xdfe9ff, 4, [0, -9, -4]) // cool rim from below and behind
  panel(12, 6, 0xffffff, 2.5, [0, 11, -2]) // top
  const tex = pmrem.fromScene(studio, 0.015).texture
  studio.traverse((o) => {
    const m = o as THREE.Mesh
    if (m.isMesh) {
      m.geometry.dispose()
      ;(m.material as THREE.Material).dispose()
    }
  })
  return tex
}

export default function ExplodedMotor({ stages, modelUrl }: { stages: ExplodeStage[]; modelUrl: string }) {
  const sectionRef = useRef<HTMLDivElement>(null)
  const stickyRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const labelRefs = useRef<Record<string, HTMLDivElement | null>>({})
  const [stage, setStage] = useState(0)
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading")
  const [isWide, setIsWide] = useState(true)

  useEffect(() => {
    const section = sectionRef.current
    const sticky = stickyRef.current
    const canvas = canvasRef.current
    if (!section || !sticky || !canvas) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
    } catch {
      setStatus("failed")
      return
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.toneMapping = THREE.NoToneMapping // done in the last pass, see below

    const scene = new THREE.Scene()
    let disposed = false
    const pmrem = new THREE.PMREMGenerator(renderer)
    scene.environment = studioEnvironment(pmrem) // stand-in until the studio file for this layout arrives
    // The studio: the softbox rig from the reference render, one file per layout because the rig
    // is set up around the camera.
    const studios: Partial<Record<"wide" | "tall", THREE.Texture>> = {}
    let studioFor: "wide" | "tall" | null = null
    const useStudio = (which: "wide" | "tall") => {
      studioFor = which
      const have = studios[which]
      if (have) {
        scene.environment = have
        return
      }
      new RGBELoader().load(modelUrl.replace(/[^/]+$/, `studio-${which}.hdr`), (hdr) => {
        if (disposed) return hdr.dispose()
        hdr.mapping = THREE.EquirectangularReflectionMapping
        const tex = pmrem.fromEquirectangular(hdr).texture
        hdr.dispose()
        studios[which] = tex
        if (studioFor === which) scene.environment = tex
      })
    }

    const camera = new THREE.PerspectiveCamera(22, 1, 10, 5000)
    // ambient occlusion darkens the gaps between parts and the inside of the can. Larger screens
    // only: it is too heavy for phones.
    const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }))
    composer.addPass(new RenderPass(scene, camera))
    const ao = new GTAOPass(scene, camera, 2, 2)
    ao.blendIntensity = 1
    ao.updateGtaoMaterial({ radius: 22, distanceExponent: 1.1, thickness: 5, scale: 1.4, samples: 16 })
    composer.addPass(ao)
    // Tone curve: AgX with Blender's "Medium High Contrast" look, which is a 1.2x contrast around
    // mid grey applied in the log domain, before the highlights roll off. Same maths as three's AgX
    // with that one extra line, so the colours match the path traced reference.
    const grade = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, exposure: { value: 0.86 } },
      vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform sampler2D tDiffuse; uniform float exposure; varying vec2 vUv;
        const mat3 SRGB_TO_REC2020 = mat3(vec3(0.6274, 0.0691, 0.0164), vec3(0.3293, 0.9195, 0.0880), vec3(0.0433, 0.0113, 0.8956));
        const mat3 REC2020_TO_SRGB = mat3(vec3(1.6605, -0.1246, -0.0182), vec3(-0.5876, 1.1329, -0.1006), vec3(-0.0728, -0.0083, 1.1187));
        const mat3 INSET = mat3(vec3(0.856627153315983, 0.137318972929847, 0.11189821299995), vec3(0.0951212405381588, 0.761241990602591, 0.0767994186031903), vec3(0.0482516061458583, 0.101439036467562, 0.811302368396859));
        const mat3 OUTSET = mat3(vec3(1.1271005818144368, -0.1413297634984383, -0.14132976349843826), vec3(-0.11060664309660323, 1.157823702216272, -0.11060664309660294), vec3(-0.016493938717834573, -0.016493938717834257, 1.2519364065950405));
        vec3 sigmoid(vec3 x) {
          vec3 x2 = x * x; vec3 x4 = x2 * x2;
          return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
        }
        void main() {
          vec4 t = texture2D(tDiffuse, vUv);
          vec3 c = INSET * (SRGB_TO_REC2020 * (t.rgb * exposure));
          c = log2(max(c, 1e-10));
          const float GREY = -2.473931; // log2(0.18)
          c = (c - GREY) * 1.2 + GREY;
          c = clamp((c + 12.47393) / (4.026069 + 12.47393), 0.0, 1.0);
          c = OUTSET * sigmoid(c);
          c = REC2020_TO_SRGB * pow(max(vec3(0.0), c), vec3(2.2));
          // a little extra colour on top, the dark background can take it
          float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
          c = clamp(mix(vec3(l), c, 1.28), 0.0, 1.0);
          c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
          gl_FragColor = vec4(c, 1.0);
        }`,
    })
    composer.addPass(grade)
    const root = new THREE.Group() // tilts the motor axis on screen
    const spin = new THREE.Group() // scroll driven rotation about the axis
    const rotor = new THREE.Group() // the bits that actually rotate
    const stator = new THREE.Group()
    spin.add(rotor, stator)
    root.add(spin)
    scene.add(root)

    const parts: Part[] = []
    const byName: Record<string, Part> = {}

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
        for (const mesh of meshes) {
          const name = mesh.name || mesh.parent?.name || ""
          mesh.updateWorldMatrix(true, false)
          // identical plates share one geometry in the file, so give each mesh its own copy,
          // then bake the quantised int16 positions out to floats in mm
          mesh.geometry = mesh.geometry.clone()
          const src = mesh.geometry.getAttribute("position")
          const flat = new Float32Array(src.count * 3)
          for (let i = 0; i < src.count; i++) {
            flat[i * 3] = src.getX(i)
            flat[i * 3 + 1] = src.getY(i)
            flat[i * 3 + 2] = src.getZ(i)
          }
          mesh.geometry.setAttribute("position", new THREE.BufferAttribute(flat, 3))
          mesh.geometry.applyMatrix4(mesh.matrixWorld)
          mesh.position.set(0, 0, 0)
          mesh.rotation.set(0, 0, 0)
          mesh.scale.set(1, 1, 1)
          mesh.geometry.computeBoundingBox()
          const center = mesh.geometry.boundingBox!.getCenter(new THREE.Vector3())
          const radial = new THREE.Vector3(center.x, center.y, 0)
          if (radial.lengthSq() > 1) radial.normalize()
          else radial.set(0, 0, 0)
          mesh.material = materialFor(name)
          const idx = parseInt(name.split("_")[1] ?? "0", 10) || 0
          // the CAD models 33 plates, the real stack is 30
          if (name.startsWith("lam_") && idx >= 30) mesh.visible = false
          const part = { mesh, name, center, radial, index: idx }
          parts.push(part)
          byName[name] = part
          ;(ROTOR.test(name) ? rotor : stator).add(mesh)
        }
        setStatus("ready")
      },
      undefined,
      () => setStatus("failed"),
    )

    // layout
    let width = 1
    let height = 1
    let wide = true
    const axis = new THREE.Vector3()
    const camDir = new THREE.Vector3()
    const resize = () => {
      width = sticky.clientWidth
      height = sticky.clientHeight
      wide = width / height > 1.05
      setIsWide(wide)
      renderer.setSize(width, height, false)
      composer.setPixelRatio(renderer.getPixelRatio())
      composer.setSize(width, height)
      camera.aspect = width / height
      if (wide) {
        axis.set(0.95, 0.31, 0).normalize()
        camDir.set(0.5, 0.42, 1).normalize()
      } else {
        axis.set(0.12, 1, 0).normalize()
        camDir.set(0.45, 0.62, 1).normalize()
      }
      root.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis)
      useStudio(wide ? "wide" : "tall")
      // leave room for the caption, left on desktop and bottom on phones
      if (wide) camera.setViewOffset(width, height, -width * 0.16, 0, width, height)
      else camera.setViewOffset(width, height, 0, height * 0.15, width, height)
      camera.updateProjectionMatrix()
    }
    const ro = new ResizeObserver(resize)
    ro.observe(sticky)
    resize()

    const N = stages.length
    let target = 0
    let p = 0
    const onScroll = () => {
      const rect = section.getBoundingClientRect()
      const travel = rect.height - window.innerHeight
      target = travel > 0 ? clamp01(-rect.top / travel) : 0
    }
    window.addEventListener("scroll", onScroll, { passive: true })
    onScroll()
    p = target

    let visible = true
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting), { rootMargin: "200px" })
    io.observe(section)

    const picked: Record<string, string> = {}
    const v = new THREE.Vector3()
    const look = new THREE.Vector3()
    const rimA = new THREE.Vector3()
    const rimB = new THREE.Vector3()
    let dist = 520
    let rotorAngle = 0
    let idle = 0
    let last = performance.now()
    let lastStage = -1
    let raf = 0

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      if (!visible || parts.length === 0) {
        last = now
        return
      }
      const elapsed = (now - last) / 1000
      const dt = Math.min(0.05, elapsed)
      const snap = elapsed > 0.25 // tab was hidden or throttled, don't ease from stale state
      last = now
      p = snap ? target : p + (target - p) * Math.min(1, dt * 7)
      // the last stretch of scroll holds on the final stage, so the motor is seen running before the page moves on
      const x = Math.min(N - 1, p * N)

      // one eased 0..1 per explode step, all folded back in the last stage
      const back = ease(clamp01((x - (N - 2)) / 0.75))
      const e = [1, 2, 3, 4, 5].map((i) => ease(clamp01((x - (i - 1)) / 0.7)) * (1 - back))
      const [e1, e2, e3, e4, e5] = e

      const s = Math.min(N - 1, Math.max(0, Math.floor(x + 0.4)))
      if (s !== lastStage) {
        lastStage = s
        setStage(s)
      }

      const f4 = e4 * (1 - e5) // the plate fan closes again for the last stage
      const lift = 84 * e1 + 34 * f4 - 20 * e5
      const open = e2 * (1 - e5)
      const zCan = lift + 58 * open
      const zFace = lift + 84 * open + 14 * e5
      const zShaft = zFace + 46 * e5
      const zClamp = 50 * f4 + 9 * e3 + 6 * e5
      for (const part of parts) {
        const n = part.name
        let z = 0
        let r = 0
        if (n.startsWith("lam_")) z = part.index * 1.5 * f4
        else if (n.startsWith("coil_")) r = 20 * e3
        else if (n.startsWith("mag_")) {
          z = lift
          r = 12 * open
        } else if (n === "backiron") z = zCan
        else if (n === "faceplate") z = zFace
        else if (n.startsWith("screwface")) z = zFace + 18 * Math.max(e2, e5)
        else if (n === "shaft") z = zShaft
        else if (n.startsWith("screwhub")) z = zShaft + 20 * Math.max(e2, e5)
        else if (n === "p47") z = zClamp
        else if (n.startsWith("screwclamp")) z = zClamp + 14 * Math.max(e3, e5)
        else if (n === "bearing_b") z = -34 * e5
        else if (n === "mount") z = -48 * e5
        else if (n === "bearing_a") z = -60 * e5
        else if (n === "p64") z = -67 * e5
        else if (n === "p66") z = -74 * e5
        else if (n === "p68") z = -80 * e5
        else if (n === "p67") z = -86 * e5
        else if (n.startsWith("screwmount")) z = -86 * e5
        else if (n === "p69") z = -98 * e5
        else if (n === "enc_base") z = -106 * e5
        else if (n === "enc_pcb") z = -116 * e5
        else if (n === "enc_cover") z = -126 * e5
        part.mesh.position.set(part.radial.x * r, part.radial.y * r, z)
        // The studio reflection is not blocked by other parts, so anything sitting inside the can
        // would glow as if it were out in the open. Dim it until the part in front has moved away.
        const mat = part.mesh.material as THREE.MeshStandardMaterial
        const base = (mat.userData.env as number | undefined) ?? 1
        if (n.startsWith("lam_")) {
          // fanned out, each plate would catch a glancing reflection that its neighbours really block
          const lam = mat as THREE.MeshPhysicalMaterial
          lam.envMapIntensity = base * (0.3 + 0.7 * e1) * (1 - 0.8 * f4)
          lam.specularIntensity = 1 - 0.85 * f4
          lam.clearcoat = 0.12 * (1 - f4)
        } else if (n.startsWith("coil_") || n === "p47" || n.startsWith("screwclamp")) mat.envMapIntensity = base * (0.3 + 0.7 * e1)
        else if (n.startsWith("mag_")) mat.envMapIntensity = base * (0.35 + 0.65 * open)
        else if (n.startsWith("bearing") || n === "p64" || n === "p66" || n === "p68" || n === "p67") mat.envMapIntensity = base * (0.3 + 0.7 * e5)
        if (n.startsWith("mag_")) {
          // bare nickel when assembled, north and south once they are out
          const m = part.mesh.material as THREE.MeshStandardMaterial
          const north = n.endsWith("N")
          const tint = open
          m.color.setRGB(0.56, 0.57, 0.6).lerp(north ? NORTH : SOUTH, tint)
          m.metalness = 1 - 0.9 * tint
          m.userData.env = 1 - 0.45 * tint // painted faces pick up less of the studio than bare nickel
          m.roughness = 0.2 + 0.22 * tint
        }
      }

      // spin with scroll, a slow idle drift, and a real spin up at the very end
      idle += dt * 0.12
      spin.rotation.z = -p * Math.PI * 1.6 - idle
      const runUp = clamp01((x - (N - 1.35)) / 0.35)
      rotorAngle += dt * 26 * runUp * runUp
      rotor.rotation.z = rotorAngle

      // frame whatever length the stack currently is
      const zMin = -41 - 126 * e5
      const zMax = 57 + zShaft + 20 * Math.max(e2, e5)
      const mid = (zMin + zMax) / 2
      const len = zMax - zMin
      const across = 100 + 40 * e3
      const fovV = (camera.fov * Math.PI) / 180
      const fovH = 2 * Math.atan(Math.tan(fovV / 2) * camera.aspect)
      const usable = wide ? 0.64 : 0.64
      const along = wide ? fovH * usable : fovV * usable
      const cross = wide ? fovV * 0.8 : fovH * 0.86
      const want = Math.max((len * 0.5 * 1.02) / Math.tan(along / 2), (across * 0.5 * 1.25) / Math.tan(cross / 2))
      dist = snap ? want : dist + (want - dist) * Math.min(1, dt * 5)
      look.copy(axis).multiplyScalar(mid)
      camera.position.copy(look).addScaledVector(camDir, dist)
      camera.lookAt(look)

      scene.updateMatrixWorld()
      ao.enabled = wide
      composer.render()

      // callouts follow whichever matching part currently faces the camera best
      const stacked: { el: HTMLDivElement; sy: number; cx: number; half: number; top?: number }[] = []
      for (let si = 0; si < N; si++) {
        const active = si === s ? 1 : 0
        for (const c of stages[si].callouts) {
          const el = labelRefs.current[c.id]
          if (!el) continue
          if (!active) {
            el.style.opacity = "0"
            continue
          }
          const re = new RegExp(c.pick)
          let best: Part | null = null
          let bestScore = -Infinity
          for (const part of parts) {
            if (!re.test(part.name)) continue
            v.copy(part.center)
            if (c.at === "top") v.z = part.mesh.geometry.boundingBox!.max.z
            if (c.at === "rim") v.addScaledVector(part.radial, 4)
            v.applyMatrix4(part.mesh.matrixWorld)
            const toCam = v.clone().sub(camera.position).normalize()
            const pr = v.clone().project(camera)
            let score = c.side === "left" ? -pr.x : c.side === "up" ? pr.y : pr.x
            score -= toCam.dot(camDir) * -0.0 // keep ties stable
            if (part.name === picked[c.id]) score += 0.06
            // prefer the near side of the motor
            const depth = v.clone().sub(look).dot(camDir)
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
          picked[c.id] = best.name
          v.copy(best.center)
          if (c.at === "top") v.z = best.mesh.geometry.boundingBox!.max.z
          v.applyMatrix4(best.mesh.matrixWorld)
          if (c.at === "rim" && best.radial.lengthSq() < 0.25) {
            // a part centred on the axis: put the dot on its outer surface, on the side the label goes
            const bb = best.mesh.geometry.boundingBox!
            const e = camera.matrixWorld.elements
            const side = c.side === "up" ? rimA.set(e[4], e[5], e[6]) : rimA.set(e[0], e[1], e[2]).multiplyScalar(c.side === "left" ? -1 : 1)
            side.addScaledVector(axis, -side.dot(axis)).normalize()
            rimB.copy(camDir).addScaledVector(axis, -camDir.dot(axis)).normalize()
            v.addScaledVector(side.addScaledVector(rimB, 0.8).normalize(), ((bb.max.x - bb.min.x) / 2) * 0.985)
          }
          v.project(camera)
          const sx = (v.x * 0.5 + 0.5) * width
          const sy = (-v.y * 0.5 + 0.5) * height
          el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`
          if (!wide) {
            // phones: label sits above its dot, nudged sideways so it never leaves the screen
            const half = (el.dataset.w ? +el.dataset.w : (el.dataset.w = String(el.querySelector("[data-text]")?.clientWidth ?? 80), +el.dataset.w)) / 2
            const cx = Math.min(width - half - 8, Math.max(half + 8, sx))
            el.style.setProperty("--dx", `${(cx - sx).toFixed(1)}px`)
            stacked.push({ el, sy, cx, half })
          }
          // fully shown for most of the stage, with short fades at either end
          const settle = clamp01((x - (si - 0.4)) / 0.15) * clamp01((si + 0.6 - x) / 0.1)
          el.style.opacity = String(ease(settle))
        }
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
        it.top = top
        it.el.style.setProperty("--len", `${(it.sy - top).toFixed(0)}px`)
      }
    }
    raf = requestAnimationFrame(frame)

    return () => {
      disposed = true
      cancelAnimationFrame(raf)
      window.removeEventListener("scroll", onScroll)
      ro.disconnect()
      io.disconnect()
      parts.forEach((part) => {
        part.mesh.geometry.dispose()
        ;(part.mesh.material as THREE.Material).dispose()
      })
      Object.values(studios).forEach((t) => t?.dispose())
      composer.dispose()
      pmrem.dispose()
      renderer.dispose()
    }
  }, [modelUrl, stages])

  return (
    <div ref={sectionRef} style={{ height: `${(stages.length + 1) * 95}vh` }} className="relative">
      <div ref={stickyRef} className="sticky top-14 h-[calc(100svh-3.5rem)] overflow-hidden bg-black">
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden />

        {status !== "ready" && (
          <div className="absolute inset-0 flex items-center justify-center">
            <span className={cn(mono.className, "text-[11px] uppercase tracking-[0.08em] text-foreground/50")}>
              {status === "loading" ? "Loading the CAD" : "3D view needs WebGL"}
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
                    !isWide && "bottom-1 left-0 -translate-x-1/2 flex-col-reverse",
                    isWide && c.side === "left" && "right-1 -top-[10px] flex-row-reverse",
                    isWide && c.side === "right" && "left-1 -top-[10px]",
                    isWide && c.side === "up" && "left-0 bottom-1 flex-col-reverse items-start",
                  )}
                >
                  <span
                    style={!isWide ? { height: "var(--len, 28px)" } : undefined}
                    className={cn("bg-signal/80", !isWide ? "w-px" : c.side === "up" ? "h-7 w-px md:h-12" : "h-px w-6 md:w-12")}
                  />
                  <span
                    data-text
                    style={!isWide ? { transform: "translateX(var(--dx, 0px))" } : undefined}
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
