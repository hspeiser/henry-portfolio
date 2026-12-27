"use client"

import * as THREE from "three"
import AssemblyViewer, { clamp01, ease, type AssemblyProps, type AssemblyMotion } from "@/components/assembly-viewer"

const ROTOR = /^(shaft|faceplate|backiron|mag_|p66|p67|p68|screwface|screwhub)/
const NORTH = new THREE.Color(0xff3b1f)
const SOUTH = new THREE.Color(0x2f6bff)

// Same colours and finishes as the path traced reference scene.
function materialFor(name: string) {
  const metal = (color: number, roughness: number) => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness })
  const coated = (color: number, metalness: number, roughness: number, clearcoat: number) =>
    new THREE.MeshPhysicalMaterial({ color, metalness, roughness, clearcoat, clearcoatRoughness: 0.15 })
  if (name.startsWith("lam_")) return dim(coated(0x0b7468, 0.1, 0.58, 0.12), 0.5) // the teal varnish over steel
  if (name.startsWith("coil_")) return wireMaterial(coated(0xe38743, 1, 0.3, 0.3))
  if (name.startsWith("mag_")) return new THREE.MeshStandardMaterial({ color: 0xc9c6c0, metalness: 1, roughness: 0.2 })
  if (name === "backiron") return metal(0x7e8389, 0.38)
  if (name === "faceplate") return metal(0xaab1b6, 0.32)
  if (name === "mount") return metal(0xbfc8ce, 0.28)
  if (name === "shaft") return metal(0xc2c5c8, 0.22)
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

const createMotion: AssemblyMotion = (spin) => {
  const rotor = new THREE.Group() // the bits that actually rotate
  const stator = new THREE.Group()
  spin.add(rotor, stator)

  // The end plate has a distinct profile. Batch the other 29, keeping their
  // transforms in the scene for label projection when the stack fans out.
  let plates: THREE.InstancedMesh | undefined
  const plateTransform = new THREE.Matrix4()
  let rotorAngle = 0
  let idle = 0

  return {
    add(mesh, name) {
      const group = ROTOR.test(name) ? rotor : stator
      group.add(mesh)
      if (name.startsWith("lam_") && name !== "lam_00") {
        if (!plates) {
          plates = new THREE.InstancedMesh(mesh.geometry, mesh.material, 29)
          plates.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
          plates.frustumCulled = false
          stator.add(plates)
        }
        mesh.visible = false
      }
    },
    dispose() { plates?.dispose() },
    update({ parts, x, p, dt, N }) {
      // rotor off, then the can and the coils open together, then it all folds back.
      // e4 and e5 (plate fan, hub and encoder) are not part of the short version.
      const back = ease(clamp01((x - (N - 2)) / 0.75))
      const e = [1, 2, 2, Infinity, Infinity].map((i) => ease(clamp01((x - (i - 1)) / 0.7)) * (1 - back))
      const [e1, e2, e3, e4, e5] = e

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

      if (plates) {
        const pitch = 0.762 + 1.5 * f4
        for (let i = 0; i < plates.count; i++) {
          plates.setMatrixAt(i, plateTransform.makeTranslation(0, 0, i * pitch + 1.5 * f4))
        }
        plates.instanceMatrix.needsUpdate = true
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
      return { mid, len, across }
    },
  }
}

export default function ExplodedMotor(props: AssemblyProps) {
  return <AssemblyViewer studio {...props} fallbackImage="/motor/photos/parts-flatlay-sm.jpg" createMotion={createMotion} materialFor={materialFor} />
}
