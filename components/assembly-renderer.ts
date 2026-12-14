import * as THREE from "three"
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js"
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js"
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js"

// Build the reflection environment once in GPU memory.
function studioEnvironment(pmrem: THREE.PMREMGenerator, light: boolean) {
  const studio = new THREE.Scene()
  studio.background = light ? new THREE.Color(0.095, 0.11, 0.13) : new THREE.Color(0x101010)
  const panel = (w: number, h: number, color: number, power: number, pos: [number, number, number]) => {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide, toneMapped: false })
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat)
    mesh.position.set(...pos)
    mesh.lookAt(0, 0, 0)
    studio.add(mesh)
  }
  if (light) {
    // Broad softboxes, a floor bounce and black flags shape the reflections on
    // turned surfaces without a network request or a second HDR on rotation.
    panel(14, 11, 0xfff8ef, 6.2, [4, 10, 6])
    panel(8, 17, 0xeff8ff, 4.8, [-10, 3, 3])
    panel(18, 4, 0xffffff, 4.1, [1, 4, -10])
    panel(24, 18, 0xf3f7ff, 0.24, [0, -11, 0])
    panel(5, 16, 0xffffff, 0.035, [9, 1, 4])
    panel(18, 3, 0xffffff, 0.045, [-2, -3, 10])
  } else {
    panel(16, 12, 0xffffff, 5, [6, 7, 9]) // key, up and to the right of the camera
    panel(10, 10, 0xfff3e4, 1.6, [-3, 1, 12]) // soft fill from the camera side
    panel(3, 18, 0xfff0dc, 5, [-11, 2, 2]) // warm strip on the left
    panel(20, 3, 0xdfe9ff, 4, [0, -9, -4]) // cool rim from below and behind
    panel(12, 6, 0xffffff, 2.5, [0, 11, -2]) // top
  }
  const target = pmrem.fromScene(studio, 0.015)
  studio.traverse((o) => {
    const m = o as THREE.Mesh
    if (m.isMesh) {
      m.geometry.dispose()
      ;(m.material as THREE.Material).dispose()
    }
  })
  return target
}

type Layout = "wide" | "tall"

export function createAssemblyRenderer(canvas: HTMLCanvasElement, scene: THREE.Scene, camera: THREE.PerspectiveCamera, light = false) {
  // MSAA belongs on the geometry pass. The final canvas only receives a fullscreen triangle.
  // A null context is routine on devices with hardware acceleration disabled.
  // Check before Three logs a startup error and the dev overlay covers the poster.
  const context = canvas.getContext("webgl2", { alpha: true })
  if (!context) throw new Error("WebGL2 unavailable")
  const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true })
  let shaderFailed = false
  if (light) renderer.debug.onShaderError = () => { shaderFailed = true }
  const gl = renderer.getContext() as WebGL2RenderingContext
  const hdr = renderer.extensions.has("EXT_color_buffer_float") || renderer.extensions.has("EXT_color_buffer_half_float")
  const sampleCounts: Int32Array = gl.getInternalformatParameter(gl.RENDERBUFFER, hdr ? gl.RGBA16F : gl.RGBA8, gl.SAMPLES)
  const modest = light && (matchMedia("(pointer: coarse)").matches || navigator.hardwareConcurrency <= 4)
  const color = new THREE.WebGLRenderTarget(1, 1, {
    type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType,
    samples: sampleCounts.find(n => n <= (modest ? 2 : 4)) ?? 0,
  })
  const pmrem = hdr ? new THREE.PMREMGenerator(renderer) : null
  const studios = new Map<Layout, THREE.WebGLRenderTarget>()
  const loading = new Set<Layout>()
  let fallback: THREE.WebGLRenderTarget | undefined
  let layout: Layout
  let disposed = false
  let ao: GTAOPass | undefined

  if (!hdr) {
    // Direct lighting keeps metals visible on GPUs without renderable floating-point textures.
    const key = new THREE.DirectionalLight(0xfff4e5, 3)
    key.position.set(6, 7, 9)
    const rim = new THREE.DirectionalLight(0xe5edff, 2)
    rim.position.set(-8, -3, 1)
    scene.add(key, rim, new THREE.HemisphereLight(0xffffff, 0x777777, 1.2))
  }

  function loadStudio(which: Layout) {
    if (light) return
    layout = which
    const generator = pmrem
    if (!generator) return
    const cached = studios.get(which)
    if (cached) {
      scene.environment = cached.texture
      return
    }
    if (loading.has(which)) return
    loading.add(which)
    new RGBELoader().load(`/motor/studio-${which}.hdr`, (image) => {
      loading.delete(which)
      if (!disposed) {
        const target = generator.fromEquirectangular(image)
        studios.set(which, target)
        if (layout === which) scene.environment = target.texture
        if (scene.environment !== fallback?.texture) {
          fallback?.dispose()
          fallback = undefined
        }
      }
      image.dispose()
    }, undefined, () => loading.delete(which))
  }

  // Tone curve: AgX with Blender's "Medium High Contrast" look, which is a 1.2x contrast around
  // mid grey applied in the log domain, before the highlights roll off. Same maths as three's AgX
  // with that one extra line, so the colours match the path traced reference.
  const grade = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, tAO: { value: null }, useAO: { value: false }, exposure: { value: light ? 0.9 : 0.86 }, studio: { value: light } },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform sampler2D tDiffuse; uniform sampler2D tAO; uniform bool useAO; uniform bool studio; uniform float exposure; varying vec2 vUv;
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
        if (studio && t.a < 0.001) { gl_FragColor = vec4(0.0); return; }
        if (studio) { t.a = min(t.a, 1.0); t.rgb /= t.a; }
        if (useAO) t.rgb *= texture2D(tAO, vUv).rgb;
        vec3 c = INSET * (SRGB_TO_REC2020 * (t.rgb * exposure));
        c = log2(max(c, 1e-10));
        const float GREY = -2.473931; // log2(0.18)
        c = (c - GREY) * 1.2 + GREY;
        c = clamp((c + 12.47393) / (4.026069 + 12.47393), 0.0, 1.0);
        c = OUTSET * sigmoid(c);
        c = REC2020_TO_SRGB * pow(max(vec3(0.0), c), vec3(2.2));
        // a little extra colour on top, the dark background can take it
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = clamp(mix(vec3(l), c, studio ? 1.08 : 1.28), 0.0, 1.0);
        c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
        gl_FragColor = studio ? vec4(c * t.a, t.a) : vec4(c, 1.0);
      }`,
  })
  grade.renderToScreen = true

  function releaseAO() {
    if (!ao) return
    // Three r169 leaves these two materials out of GTAOPass.dispose().
    ao.gtaoMaterial.dispose()
    ao.blendMaterial.dispose()
    ao.dispose()
    ao = undefined
  }

  const maxSide = Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), renderer.capabilities.maxTextureSize)
  function resize(width: number, height: number, wide: boolean, quality = 1) {
    // Bound allocations on very tall or high-DPI screens without reducing normal phone/laptop detail.
    const budget = !light ? 6_000_000 : modest ? 850_000 : 2_200_000
    const ratio = Math.min(window.devicePixelRatio, 2, maxSide / Math.max(width, height), Math.sqrt(budget / (width * height))) * quality
    renderer.setDrawingBufferSize(width, height, ratio)
    color.setSize(canvas.width, canvas.height)
    if (wide && hdr && !modest && quality > 0.75) {
      const scale = light ? 0.55 : 1
      const aw = Math.max(1, Math.round(canvas.width * scale))
      const ah = Math.max(1, Math.round(canvas.height * scale))
      if (!ao) {
        ao = new GTAOPass(scene, camera, aw, ah)
        ao.updateGtaoMaterial({ radius: 22, distanceExponent: 1.1, thickness: 5, scale: 1.4, samples: light ? 8 : 16 })
        // Keep the denoised map. Apply its original multiply blend in the grade shader,
        // saving two full-screen draws and a second multisampled HDR target.
        ao.output = GTAOPass.OUTPUT.Off
        ao.gtaoRenderTarget.depthBuffer = false
        ao.pdRenderTarget.depthBuffer = false
      }
      ao.setSize(aw, ah)
    } else releaseAO()
    grade.uniforms.useAO.value = Boolean(ao)
    grade.uniforms.tAO.value = ao?.gtaoMap ?? null
    loadStudio(wide ? "wide" : "tall")
  }

  function render() {
    if (pmrem && !scene.environment) {
      fallback = studioEnvironment(pmrem, light)
      scene.environment = fallback.texture
    }
    renderer.setRenderTarget(color)
    renderer.render(scene, camera)
    // Additive transparent effects must not cast solid silhouettes in the AO map.
    if (ao) {
      const layers = camera.layers.mask
      camera.layers.disable(1)
      try {
        ao.render(renderer, color, color, 0, false)
      } finally {
        camera.layers.mask = layers
      }
    }
    grade.render(renderer, color, color, 0, false)
    if (shaderFailed || gl.isContextLost()) throw new Error("Assembly render unavailable")
  }

  function dispose() {
    disposed = true
    releaseAO()
    grade.dispose()
    color.dispose()
    fallback?.dispose()
    studios.forEach(target => target.dispose())
    pmrem?.dispose()
    renderer.dispose()
  }

  return { resize, render, dispose }
}
