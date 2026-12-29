"use client"

import * as THREE from "three"
import AssemblyViewer, { clamp01, ease, type AssemblyProps, type AssemblyMotion } from "@/components/assembly-viewer"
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

const createMotion: AssemblyMotion = (spin) => {
  // Exhaust, modelled on the steel nozzle test fire: a white-hot core right at the nozzle, a long
  // orange flame with sparks in it, and a thick white smoke plume behind. All of it is driven
  // by the simulated thrust curve. Particles live in the motor's own frame, axis +Z.
  const EXIT = 69.3 // mm, nozzle exit plane
  const compact = typeof window !== "undefined" && (window.matchMedia("(pointer: coarse)").matches || navigator.hardwareConcurrency <= 4)
  // One soft, textured sprite shared by the whole smoke trail.
  const pixels = new Uint8Array(128 * 128)
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
    const u = (x - 63.5) / 64
    const v = (y - 63.5) / 64
    const cloud = 0.70 + 0.14 * Math.sin(u * 8 + Math.sin(v * 13)) * Math.cos(v * 9 + u * 3)
      + 0.1 * Math.cos(u * 21 - v * 6) * Math.sin(v * 19 + Math.cos(u * 12)) + 0.05 * Math.sin(u * 47 + v * 38)
    pixels[y * 128 + x] = Math.round(255 * cloud * Math.max(0, 1 - u * u - v * v) ** 2)
  }
  const puff = new THREE.DataTexture(pixels, 128, 128, THREE.RedFormat)
  puff.magFilter = puff.minFilter = THREE.LinearFilter
  puff.needsUpdate = true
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
      uniforms: { scale: { value: 1 }, puff: { value: puff } },
      vertexShader: `attribute float size; attribute vec4 color; varying vec4 vCol; uniform float scale;
        varying vec2 axis; varying float angle;
        void main() {
          vCol = color;
          if(color.a <= 0.) { gl_Position = vec4(2.,2.,2.,1.); gl_PointSize=1.; return; }
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          axis = normalize(modelViewMatrix[2].xy);
          axis.y = -axis.y;
          angle = float(gl_VertexID) * 2.39996;
          gl_PointSize = min(192., size * scale / -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: additive ? `
        varying vec4 vCol; varying vec2 axis;
        void main(){
          vec2 p = gl_PointCoord - .5;
          vec2 q = vec2(dot(p,axis),dot(p,vec2(-axis.y,axis.x)));
          float glow = exp(-q.x*q.x*24. - q.y*q.y*490.);
          gl_FragColor = vec4(vCol.rgb * 2.5, vCol.a * glow);
        }` : `
        varying vec4 vCol; varying float angle; uniform sampler2D puff;
        void main(){
          float c = cos(angle), s = sin(angle);
          vec2 p = mat2(c,-s,s,c)*(gl_PointCoord-.5);
          if(dot(p,p)>.25) discard;
          gl_FragColor=vec4(vCol.rgb,vCol.a*texture2D(puff,p+.5).r);
        }`,
    })
    const pts = new THREE.Points(geo, mat)
    pts.frustumCulled = false
    const vel = new Float32Array(count * 3)
    const age = new Float32Array(count).fill(1e9)
    const life = new Float32Array(count).fill(1)
    const base = new Float32Array(count) // size at birth; negative marks a spark
    return { pts, geo, mat, pos, col, size, base, vel, age, life, count, next: 0 }
  }
  const fire = makeSystem(compact ? 96 : 192, true)
  const smoke = makeSystem(compact ? 180 : 400, false)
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
      side: THREE.FrontSide,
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
          vec2 uv = vec2(vU * 8.0 - time * 10.0, (vLocal.x + vLocal.z*.6)*.46);
          float turbulence = noise(uv) * .56 + noise(uv*2.31+vec2(time,4.))*.29 + noise(uv*5.2)*.15;
          float edge = smoothstep(.04,.94,vFace) * smoothstep(.02,.7,vFace + (turbulence-.5)*vU*1.6);
          float fade = (1.0 - smoothstep(.14,1.0,vU + (turbulence-.5)*.48)) * (1.0 - smoothstep(.68,1.,vU));
          float energy = gain * k * edge * fade * mix(.62,1.42,turbulence);
          vec3 col = mix(hot, cool, smoothstep(.02,.68,vU));
          float coverage = min(1., sqrt(energy));
          gl_FragColor = vec4(col * energy / max(coverage, .001), coverage);
        }`,
    })
    const mesh = new THREE.Mesh(geo, mat)
    mesh.rotation.x = Math.PI / 2 // lathe axis +Y onto the motor axis +Z
    mesh.renderOrder = 11
    mesh.frustumCulled = false
    mesh.layers.set(1)
    spin.add(mesh)
    return { mesh, mat, geo }
  }
  // radius in units of the nozzle exit radius, u along the jet 0..1
  const sheath = flameShell([[0, 1.15], [0.15, 2.6], [0.4, 4.6], [0.65, 6.2], [0.85, 7.0], [0.96, 6.4], [1, 4.5]], [1.0, 0.52, 0.14], [1.0, 0.13, 0.012], 3.1)
  const core = flameShell([[0, 0.95], [0.2, 1.6], [0.5, 2.6], [0.78, 3.2], [0.94, 2.6], [1, 1.4]], [1.0, 0.97, 0.9], [1.0, 0.49, 0.11], 8.5)
  const emit = (sys: ReturnType<typeof makeSystem>, n: number, init: (i: number) => void) => {
    for (let j = 0; j < n; j++) {
      const i = sys.next
      sys.next = (sys.next + 1) % sys.count
      sys.age[i] = 0
      init(i)
    }
  }
  // Keep vertex buffers fixed and update only the active systems.
  const haloMap = new THREE.DataTexture(new Uint8Array(64 * 64 * 4),64,64)
  for (let i = 0; i < 4096; i++) {
    const r2 = ((i % 64 - 31.5) ** 2 + (Math.floor(i / 64) - 31.5) ** 2) / 1024
    haloMap.image.data.set([255,255,255,Math.round(255 * Math.exp(-5*r2) * Math.max(0,1-r2))], i*4)
  }
  haloMap.magFilter = haloMap.minFilter = THREE.LinearFilter
  haloMap.needsUpdate = true
  const halos = [0,1,2,3,4].map(i => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      color: i ? 0xff6418 : 0xffb450, blending: THREE.AdditiveBlending,
      map: haloMap, depthWrite: false, transparent: true,
    }))
    sprite.renderOrder = 12
    sprite.layers.set(1)
    spin.add(sprite)
    return sprite
  })
  const stepSystems = (dt: number, k: number, burnFrac: number) => {
    // emission and exit speed both follow thrust
    if (k > 0.01) {
      emit(fire, Math.round(3 * k * dt * 60 + Math.random() * 0.6), (i) => {

        const ang = Math.random() * Math.PI * 2
        const rr = Math.random() * 4
        fire.pos[i * 3] = Math.cos(ang) * rr
        fire.pos[i * 3 + 1] = Math.sin(ang) * rr
        fire.pos[i * 3 + 2] = EXIT + Math.random() * 3
        const sp = (1100 + 900 * k) * (0.8 + Math.random() * 0.4) * 0.7
        const spread = 0.18
        fire.vel[i * 3] = Math.cos(ang) * sp * spread * Math.random()
        fire.vel[i * 3 + 1] = Math.sin(ang) * sp * spread * Math.random()
        fire.vel[i * 3 + 2] = sp
        fire.life[i] = 0.26 + Math.random() * 0.26
        fire.base[i] = 6 + 10 * Math.random()
      })
      emit(smoke, Math.round((compact ? 160 : 340) * Math.sqrt(k) * (0.6 + 0.4 * burnFrac) * dt), (i) => {
        const ang = Math.random() * Math.PI * 2
        smoke.pos[i * 3] = Math.cos(ang) * 4
        smoke.pos[i * 3 + 1] = Math.sin(ang) * 4
        smoke.pos[i * 3 + 2] = EXIT + 95 + Math.random() * 130
        const sp = 150 + 155 * Math.random()
        smoke.vel[i * 3] = Math.cos(ang) * 18 * Math.random()
        smoke.vel[i * 3 + 1] = Math.sin(ang) * 18 * Math.random() + 8
        smoke.vel[i * 3 + 2] = sp
        smoke.life[i] = 1.2 + Math.random() * 1.0
        smoke.base[i] = 46 + 52 * Math.random()
      })
    }
    for (let i = 0; i < fire.count; i++) {
      const age = (fire.age[i] += dt)
      const t = age / fire.life[i]
      if (t >= 1) {
        fire.col[i * 4 + 3] = 0
        continue
      }
      fire.vel[i * 3 + 2] *= Math.exp(-0.45 * dt)
      for (let c = 0; c < 3; c++) fire.pos[i * 3 + c] += fire.vel[i * 3 + c] * dt
      fire.col[i * 4] = 1.8
      fire.col[i * 4 + 1] = 0.68 * (1-t) + 0.08
      fire.col[i * 4 + 2] = 0.17 * (1-t)
      fire.col[i * 4 + 3] = (1-t) ** 2
      fire.size[i] = fire.base[i] * (1 - 0.55*t)
    }
    for (let i = 0; i < smoke.count; i++) {
      const age = (smoke.age[i] += dt)
      const t = age / smoke.life[i]
      if (t >= 1) {
        smoke.col[i * 4 + 3] = 0
        continue
      }
      smoke.vel[i * 3 + 2] *= Math.exp(-0.78 * dt)
      for (let c = 0; c < 3; c++) smoke.pos[i * 3 + c] += smoke.vel[i * 3 + c] * dt
      const grey = 0.55 - 0.15 * t
      smoke.col[i * 4] = grey
      smoke.col[i * 4 + 1] = grey
      smoke.col[i * 4 + 2] = grey * 1.04
      smoke.col[i * 4 + 3] = (compact ? 0.19 : 0.105) * Math.min(1, t * 5) * (1 - t) ** 2
      smoke.size[i] = smoke.base[i] * (0.42 + 1.7 * t)
    }
    fire.geo.attributes.position.needsUpdate = true
    fire.geo.attributes.color.needsUpdate = true
    fire.geo.attributes.size.needsUpdate = true
    smoke.geo.attributes.position.needsUpdate = true
    smoke.geo.attributes.color.needsUpdate = true
    smoke.geo.attributes.size.needsUpdate = true
  }

  let burnT = 0
  let particleTail = 0
  let idle = 0

  return {
    add(mesh, name) {
      spin.add(mesh)
    },
    update({ parts, x, p, dt, N, now, pixelsPerUnit }) {
      // Same timing as the motor page. Each stage moves for the first 70 percent and holds for the rest.
      // The ends come off, the liner and propellant slide out, then it all folds back and fires.
      const back = ease(clamp01((x - (N - 2)) / 0.75))
      const [e1, e3] = [1, 2].map((i) => ease(clamp01((x - (i - 1)) / 0.7)) * (1 - back))
      const e4 = e3
      const e2 = e1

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
      spin.rotation.z = -p * Math.PI * 1.6 - idle

      // last stage: fire it. Thrust follows the simulated curve, then it waits and fires again.
      const lit = clamp01((x - (N - 1.09)) / 0.09)
      burnT = lit > 0 ? burnT + dt : 0
      const cycle = burnT % 3.4
      const thrust = thrustAt(cycle - 0.2) / PEAK
      const k = lit * thrust
      // Once the last particle expires there is no simulation or buffer upload until ignition.
      if (k > 0.01) particleTail = 2.2
      fire.pts.visible = smoke.pts.visible = particleTail > 0
      if (particleTail > 0) {
        stepSystems(dt, k, clamp01((cycle - 0.2) / 1.68))
        particleTail -= dt
      }
      const pxScale = pixelsPerUnit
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
      for (let i = 0; i < halos.length; i++) {
        const sprite = halos[i]
        sprite.visible = k > 0.003
        sprite.position.z = EXIT + 6 + i * jet * 0.115
        sprite.scale.setScalar((82 + 31*i) * (0.78 + 0.22*k))
        sprite.material.opacity = k * (i === 0 ? .94 : .44 / i)
      }
      if (lit > 0) zMax = Math.max(zMax, EXIT + 430 * lit)

      // frame whatever length the stack currently is
      const mid = (zMin + zMax) / 2
      // don't zoom all the way in on the closed motor, since the camera has to back up again for the flame
      const len = Math.max(zMax - zMin, 220)
      const across = 50
      return { mid, len, across }
    },
    dispose() {
      puff.dispose()
      haloMap.dispose()
      for (const sprite of halos) sprite.material.dispose()
      for (const system of [sheath, core, fire, smoke]) {
        system.geo.dispose()
        system.mat.dispose()
      }
    },
  }
}

export default function ExplodedA1(props: AssemblyProps) {
  return <AssemblyViewer studio {...props} fallbackImage="/rocket/photos/flatlay-sm.jpg" createMotion={createMotion} materialFor={materialFor} initialDistance={420} wideFraction={0.56} minDistance={260} />
}
