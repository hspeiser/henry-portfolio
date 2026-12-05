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

// Scroll driven exploded view of the A1 motor, built on the same viewer as the actuator page.
// The motor axis is local +Z in millimetres with the nozzle at +Z. Every part is its own mesh.

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const ease = (t: number) => t * t * (3 - 2 * t)

import data from "@/lib/rocket-data.json"
const THRUST = data.sim.A1 as [number, number][]
const PEAK = Math.max(...THRUST.map((r) => r[1]))
const thrustAt = (t: number) => {
  let i = 0
  while (i < THRUST.length - 2 && THRUST[i + 1][0] < t) i++
  const [t0, f0] = THRUST[i]
  const [t1, f1] = THRUST[i + 1]
  return t > THRUST[THRUST.length - 1][0] ? 0 : f0 + (f1 - f0) * Math.min(1, Math.max(0, (t - t0) / (t1 - t0 || 1)))
}

type Part = {
  mesh: THREE.Mesh
  name: string
  center: THREE.Vector3
  radial: THREE.Vector3
  index: number
}

// Colours from the real parts: bare aluminium case and caps, the 3D printed steel nozzle,
// the red phenolic liner, grey APCP and red silicone O-rings.
function materialFor(name: string) {
  const metal = (color: number, roughness: number) => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness })
  const matte = (color: number, roughness: number) => new THREE.MeshStandardMaterial({ color, metalness: 0, roughness })
  if (name.startsWith("casing")) return metal(0xb9bbbe, 0.32)
  if (name.startsWith("bulkhead")) return metal(0xc9c6c0, 0.24)
  if (name.startsWith("nozzle")) return metal(0x6d6a64, 0.5)
  if (name.startsWith("liner")) return dim(matte(0x8e1712, 0.8), 0.6)
  if (name.startsWith("grain")) return dim(matte(0x55575a, 0.86), 0.7)
  if (name.startsWith("oring")) return matte(0xc23a1f, 0.45)
  if (name.startsWith("snapring")) return dim(metal(0x1d1d20, 0.38), 0.7)
  return dim(new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: 0.6 }), 0.45)
}

function dim<T extends THREE.MeshStandardMaterial>(m: T, k: number): T {
  m.userData.env = k
  m.envMapIntensity = k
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

export default function ExplodedA1({ stages, modelUrl }: { stages: ExplodeStage[]; modelUrl: string }) {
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
      new RGBELoader().load(`/motor/studio-${which}.hdr`, (hdr) => {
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
    root.add(spin)
    scene.add(root)
    // Exhaust, modelled on the steel nozzle test fire: a white-hot core right at the nozzle, a long
    // orange flame with sparks in it, and a thick white smoke plume behind. All of it is driven
    // by the simulated thrust curve. Particles live in the motor's own frame, axis +Z.
    const EXIT = 69.3 // mm, nozzle exit plane
    const makeSystem = (count: number, additive: boolean) => {
      const geo = new THREE.BufferGeometry()
      const pos = new Float32Array(count * 3)
      const col = new Float32Array(count * 4)
      const size = new Float32Array(count)
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage))
      geo.setAttribute("color", new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage))
      geo.setAttribute("size", new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage))
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
        uniforms: { scale: { value: 1 } },
        vertexShader: `attribute float size; attribute vec4 color; varying vec4 vCol; uniform float scale;
          void main() { vCol = color; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = size * scale / -mv.z; gl_Position = projectionMatrix * mv; }`,
        fragmentShader: `varying vec4 vCol;
          void main() { vec2 d = gl_PointCoord - 0.5; float r = dot(d, d) * 4.0; if (r > 1.0) discard; float a = vCol.a * pow(1.0 - r, ${additive ? "2.0" : "1.4"}); gl_FragColor = vec4(vCol.rgb * ${additive ? "a" : "1.0"}, a); }`,
      })
      const pts = new THREE.Points(geo, mat)
      pts.frustumCulled = false
      const vel = new Float32Array(count * 3)
      const age = new Float32Array(count).fill(1e9)
      const life = new Float32Array(count).fill(1)
      const base = new Float32Array(count) // size at birth; negative marks a spark
      return { pts, geo, mat, pos, col, size, base, vel, age, life, count, next: 0 }
    }
    const fire = makeSystem(2600, true)
    const smoke = makeSystem(900, false)
    smoke.pts.renderOrder = 9
    fire.pts.renderOrder = 10
    spin.add(smoke.pts, fire.pts)
    const glow = new THREE.PointLight(0xff8a3c, 0, 400, 1.6)
    glow.position.set(0, 0, EXIT + 25)
    spin.add(glow)
    // The body of the flame: two glowing shells shaped like the jet in the test fire video, a narrow
    // white core inside a wider orange sheath. Brightest where you look through the most of it.
    const flameShell = (profile: [number, number][], hot: [number, number, number], cool: [number, number, number], gain: number) => {
      const pts = profile.map(([u, r]) => new THREE.Vector2(r, u))
      const geo = new THREE.LatheGeometry(pts, 48)
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { k: { value: 0 }, time: { value: 0 }, hot: { value: new THREE.Color(...hot) }, cool: { value: new THREE.Color(...cool) }, gain: { value: gain } },
        vertexShader: `varying float vU; varying float vFace; varying vec3 vLocal;
          void main() {
            vU = position.y; vLocal = position;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vec3 n = normalize(normalMatrix * normal);
            vFace = abs(dot(n, normalize(-mv.xyz)));
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: `uniform float k; uniform float time; uniform vec3 hot; uniform vec3 cool; uniform float gain;
          varying float vU; varying float vFace; varying vec3 vLocal;
          float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float noise(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
          void main() {
            // seamless around the cone: sample with the local x and z, not an angle that wraps
            float n = noise(vec2(vU * 9.0 - time * 14.0, vLocal.x * 1.3)) * 0.5 + noise(vec2(vU * 7.0 - time * 11.0 + 3.0, vLocal.z * 1.3)) * 0.5;
            float thick = pow(vFace, 1.4);
            float body = 1.0 - smoothstep(0.7, 1.0, vU);
            float a = k * gain * thick * body * (0.85 + 0.3 * n);
            vec3 col = mix(hot, cool, smoothstep(0.05, 0.85, vU));
            gl_FragColor = vec4(col * a, a);
          }`,
      })
      const mesh = new THREE.Mesh(geo, mat)
      mesh.rotation.x = Math.PI / 2 // lathe axis +Y onto the motor axis +Z
      mesh.renderOrder = 11
      mesh.frustumCulled = false
      spin.add(mesh)
      return { mesh, mat, geo }
    }
    // radius in units of the nozzle exit radius, u along the jet 0..1
    const sheath = flameShell([[0, 1.15], [0.15, 2.6], [0.4, 4.6], [0.65, 6.2], [0.85, 7.0], [0.96, 6.4], [1, 4.5]], [1.0, 0.78, 0.48], [1.0, 0.36, 0.09], 1.25)
    const core = flameShell([[0, 0.95], [0.2, 1.6], [0.5, 2.6], [0.78, 3.2], [0.94, 2.6], [1, 1.4]], [1.0, 0.97, 0.9], [1.0, 0.8, 0.45], 1.6)
    const emit = (sys: ReturnType<typeof makeSystem>, n: number, init: (i: number) => void) => {
      for (let j = 0; j < n; j++) {
        const i = sys.next
        sys.next = (sys.next + 1) % sys.count
        sys.age[i] = 0
        init(i)
      }
    }
    const fireColor = (t: number, out: number[]) => {
      // white at the exit, then yellow, orange and a dull red as it cools
      const stops = [
        [0, 1.0, 0.97, 0.9, 1.0],
        [0.12, 1.0, 0.85, 0.45, 0.95],
        [0.35, 1.0, 0.5, 0.15, 0.7],
        [0.7, 0.75, 0.2, 0.06, 0.35],
        [1, 0.3, 0.06, 0.02, 0],
      ]
      let k = 0
      while (k < stops.length - 2 && stops[k + 1][0] < t) k++
      const [t0, ...a] = stops[k]
      const [t1, ...b] = stops[k + 1]
      const f = Math.min(1, Math.max(0, (t - t0) / (t1 - t0)))
      for (let c = 0; c < 4; c++) out[c] = a[c] + (b[c] - a[c]) * f
    }
    const tmpCol = [0, 0, 0, 0]
    const stepSystems = (dt: number, k: number, burnFrac: number) => {
      // emission and exit speed both follow thrust
      if (k > 0.01) {
        emit(fire, Math.round(3 * k * dt * 60 + Math.random() * 0.6), (i) => {
          const spark = true
          const ang = Math.random() * Math.PI * 2
          const rr = Math.random() * 4
          fire.pos[i * 3] = Math.cos(ang) * rr
          fire.pos[i * 3 + 1] = Math.sin(ang) * rr
          fire.pos[i * 3 + 2] = EXIT + Math.random() * 3
          const sp = (1100 + 900 * k) * (0.8 + Math.random() * 0.4) * (spark ? 0.7 : 1)
          const spread = spark ? 0.22 : 0.12
          fire.vel[i * 3] = Math.cos(ang) * sp * spread * Math.random()
          fire.vel[i * 3 + 1] = Math.sin(ang) * sp * spread * Math.random()
          fire.vel[i * 3 + 2] = sp
          fire.life[i] = spark ? 0.45 + Math.random() * 0.3 : (0.12 + 0.16 * k) * (0.7 + Math.random() * 0.6)
          fire.base[i] = spark ? -6 : 9 + 8 * Math.random()
        })
        emit(smoke, Math.round(70 * k * (0.25 + 0.75 * burnFrac) * dt * 60), (i) => {
          const ang = Math.random() * Math.PI * 2
          smoke.pos[i * 3] = Math.cos(ang) * 4
          smoke.pos[i * 3 + 1] = Math.sin(ang) * 4
          smoke.pos[i * 3 + 2] = EXIT + 330 + Math.random() * 120
          const sp = 300 + 200 * Math.random()
          smoke.vel[i * 3] = Math.cos(ang) * 18 * Math.random()
          smoke.vel[i * 3 + 1] = Math.sin(ang) * 18 * Math.random() + 8
          smoke.vel[i * 3 + 2] = sp
          smoke.life[i] = 1.2 + Math.random() * 1.0
          smoke.base[i] = 30 + 20 * Math.random()
        })
      }
      for (let i = 0; i < fire.count; i++) {
        const age = (fire.age[i] += dt)
        const t = age / fire.life[i]
        if (t >= 1) {
          fire.col[i * 4 + 3] = 0
          continue
        }
        const spark = fire.base[i] < 0
        fire.vel[i * 3 + 2] *= spark ? 0.995 : 0.985
        if (!spark) {
          // a bit of turbulence, more as the gas slows down
          fire.vel[i * 3] += (Math.random() - 0.5) * 2600 * t * dt
          fire.vel[i * 3 + 1] += (Math.random() - 0.5) * 2600 * t * dt
        }
        for (let c = 0; c < 3; c++) fire.pos[i * 3 + c] += fire.vel[i * 3 + c] * dt
        fireColor(spark ? t * 0.5 : t, tmpCol)
        const gain = spark ? 1.6 : 0.16 + 0.14 * t
        fire.col[i * 4] = tmpCol[0] * gain
        fire.col[i * 4 + 1] = tmpCol[1] * gain
        fire.col[i * 4 + 2] = tmpCol[2] * gain
        fire.col[i * 4 + 3] = tmpCol[3]
        fire.size[i] = spark ? 4 : fire.base[i] * (0.8 + 4.5 * t * t)
      }
      for (let i = 0; i < smoke.count; i++) {
        const age = (smoke.age[i] += dt)
        const t = age / smoke.life[i]
        if (t >= 1) {
          smoke.col[i * 4 + 3] = 0
          continue
        }
        smoke.vel[i * 3 + 2] *= 0.985
        for (let c = 0; c < 3; c++) smoke.pos[i * 3 + c] += smoke.vel[i * 3 + c] * dt
        const grey = 0.55 - 0.15 * t
        smoke.col[i * 4] = grey
        smoke.col[i * 4 + 1] = grey
        smoke.col[i * 4 + 2] = grey * 1.04
        smoke.col[i * 4 + 3] = 0.12 * Math.min(1, t * 4) * (1 - t)
        smoke.size[i] = smoke.base[i] * (0.7 + 1.3 * t)
      }
      fire.geo.attributes.position.needsUpdate = true
      fire.geo.attributes.color.needsUpdate = true
      fire.geo.attributes.size.needsUpdate = true
      smoke.geo.attributes.position.needsUpdate = true
      smoke.geo.attributes.color.needsUpdate = true
      smoke.geo.attributes.size.needsUpdate = true
    }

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
          const idx = parseInt(name.split("_").pop() ?? "0", 10) || 0
          const part = { mesh, name, center, radial, index: idx }
          parts.push(part)
          byName[name] = part
          spin.add(mesh)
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
    let dist = 420
    let burnT = 0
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
      const [e1, e2, e3, e4] = [1, 2, 3, 4].map((i) => ease(clamp01((x - (i - 1)) / 0.7)) * (1 - back))

      const s = Math.min(N - 1, Math.max(0, Math.floor(x + 0.4)))
      if (s !== lastStage) {
        lastStage = s
        setStage(s)
      }

      // aft end (nozzle side) moves to +z, forward end to -z, then the propellant slides out of the case
      const grainOut = 150 * e3
      const grainFree = 110 * e4
      const aft = 60 * e1 + grainOut + grainFree
      const fwd = -60 * e2
      let zMin = Infinity
      let zMax = -Infinity
      for (const part of parts) {
        const n = part.name
        let z = 0
        if (n === "nozzle_1") z = aft
        else if (n === "oring_2") z = aft // sits in its groove on the nozzle
        else if (n === "snapring_int_2") z = aft + 46 * e1
        // the external ring clips onto the outside of the case, so it stays with the case
        else if (n === "bulkhead_1") z = fwd
        else if (n === "oring_1") z = fwd // sits in its groove on the back cap
        else if (n === "snapring_int_1") z = fwd * 1.7
        else if (n === "liner_1") z = grainOut
        else if (n === "grain_1") z = grainOut + grainFree
        part.mesh.position.set(0, 0, z)
        const bb = part.mesh.geometry.boundingBox!
        zMin = Math.min(zMin, bb.min.z + z)
        zMax = Math.max(zMax, bb.max.z + z)
        // anything still inside the case would catch studio light it can't really see
        const mat = part.mesh.material as THREE.MeshStandardMaterial
        const base = (mat.userData.env as number | undefined) ?? 1
        if (n === "liner_1" || n === "grain_1") mat.envMapIntensity = base * (0.25 + 0.75 * e3)
        else if (n.startsWith("oring") || n.startsWith("snapring")) mat.envMapIntensity = base * (0.4 + 0.6 * Math.max(e1, e2))
      }

      // slow idle turn plus a turn with scroll
      idle += dt * 0.12
      spin.rotation.z = -p * Math.PI * 1.2 - idle

      // last stage: fire it. Thrust follows the simulated curve, then it waits and fires again.
      const lit = clamp01((x - (N - 1.3)) / 0.3)
      burnT = lit > 0 ? burnT + dt : 0
      const cycle = burnT % 3.4
      const thrust = thrustAt(cycle - 0.2) / PEAK
      const k = lit * thrust
      stepSystems(dt, k, clamp01((cycle - 0.2) / 1.68))
      const pxScale = (renderer.getPixelRatio() * height) / (2 * Math.tan(((camera.fov * Math.PI) / 180) / 2))
      fire.mat.uniforms.scale.value = pxScale
      smoke.mat.uniforms.scale.value = pxScale
      glow.intensity = 9000 * k * (0.85 + 0.15 * Math.random())
      const R_EXIT = 5.33
      const jet = 260 + 160 * thrust // mm, about three motor lengths at full thrust
      for (const [shell, len] of [[sheath, jet], [core, jet * 0.8]] as const) {
        shell.mat.uniforms.k.value = k
        shell.mat.uniforms.time.value = now / 1000
        shell.mesh.visible = k > 0.003
        shell.mesh.scale.set(R_EXIT, len, R_EXIT)
        shell.mesh.position.set(0, 0, EXIT - 0.5)
      }
      if (lit > 0) zMax = Math.max(zMax, EXIT + 430 * lit)

      // frame whatever length the stack currently is
      const mid = (zMin + zMax) / 2
      const len = zMax - zMin
      const across = 50
      const fovV = (camera.fov * Math.PI) / 180
      const fovH = 2 * Math.atan(Math.tan(fovV / 2) * camera.aspect)
      const usable = wide ? 0.56 : 0.64 // room on the right for labels
      const along = wide ? fovH * usable : fovV * usable
      const cross = wide ? fovV * 0.8 : fovH * 0.86
      const want = Math.max((len * 0.5 * 1.02) / Math.tan(along / 2), (across * 0.5 * 1.25) / Math.tan(cross / 2), 260)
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
      for (const sh of [sheath, core]) {
        sh.geo.dispose()
        sh.mat.dispose()
      }
      fire.geo.dispose()
      fire.mat.dispose()
      smoke.geo.dispose()
      smoke.mat.dispose()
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
