// Each transparent sheet holds half a scroll stage, in five columns by three
// rows. Decode only the current sheet and its immediate neighbours.
export function createScrollFilm(canvas: HTMLCanvasElement, assetRoot = "/motor", transitions = 6) {
  const ctx = canvas.getContext("2d")
  if (!ctx) return null
  const cache = new Map<number, HTMLImageElement>()
  let frame = -1
  let disposed = false
  const failed = new Set<number>()

  function draw() {
    if (disposed || !ctx) return
    const image = cache.get(Math.floor(frame / 15))
    if (!image?.complete || !image.naturalWidth) {
      if (failed.has(Math.floor(frame / 15))) delete canvas.dataset.drawn
      return
    }
    const cell = frame % 15
    ctx.clearRect(0, 0, 720, 576)
    ctx.drawImage(image, cell % 5 * 720, Math.floor(cell / 5) * 576, 720, 576, 0, 0, 720, 576)
    canvas.dataset.drawn = ""
  }

  function load(id: number, priority: "high" | "low") {
    if (id < 0 || id >= transitions * 2 || cache.has(id)) return
    const image = new Image()
    cache.set(id, image)
    image.decoding = "async"
    image.fetchPriority = priority
    image.onerror = () => { failed.add(id); draw() }
    image.onload = () => { if (Math.floor(frame / 15) === id) draw() }
    image.src = `${assetRoot}/scroll/${id}.webp`
  }

  return {
    seek(x: number) {
      const next = Math.min(transitions * 30 - 1, Math.max(0, Math.round(x * 30)))
      if (next === frame) return failed.has(Math.floor(next / 15)) || Boolean(cache.get(Math.floor(next / 15))?.naturalWidth)
      frame = next
      const id = Math.floor(frame / 15)
      for (const [key, img] of cache) {
        if (Math.abs(key - id) <= 1) continue
        img.onload = img.onerror = null
        cache.delete(key)
      }
      load(id, "high")
      load(id + 1, "low")
      load(id - 1, "low")
      draw()
      return failed.has(id) || Boolean(cache.get(id)?.naturalWidth)
    },
    dispose() {
      disposed = true
      for (const img of cache.values()) img.onload = img.onerror = null
      cache.clear()
      delete canvas.dataset.drawn
    },
  }
}
