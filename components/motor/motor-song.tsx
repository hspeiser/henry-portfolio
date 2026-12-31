"use client"

import { useEffect, useRef, useState } from "react"
import { Pause, Play, Volume2, VolumeX } from "lucide-react"
import { cn } from "@/lib/utils"
import { MOTOR_ASSETS, MOTOR_SLUG } from "@/lib/motor"
import { trackEvent } from "@/lib/analytics"
import { PosterCover, useVideoReady, watchVideoTime } from "@/components/video-poster"
import song from "@/lib/motor-song.json"
import { INK } from "@/components/motor/charts"
import { Label, mono } from "@/components/notebook"

// The motor playing a tune beside what it was told to play. The video's sound is the take the music
// program recorded, lined up with the phone's own sound, so the logged notes share its clock.
// song.bin holds the spectrum of that sound (one byte per band, 60 to 5000 Hz, -110 to -20 dB)
// followed by the waveform at 8 kHz. Working from a file means it also runs while muted.

const notes = song.notes as [number, number, number[], number][] // start s, length s, MIDI notes (top first), measured amps
const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
const name = (m: number) => NAMES[m % 12] + (Math.floor(m / 12) - 1)
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12)
const noteAt = (t: number) => notes.find(([a, d]) => t >= a && t < a + d)

// Same colours as the charts: what was measured is the signal colour, what it was told to play is yellow.
const TOLD = INK.third
const HEARD = INK.measured
const FONT = `10px ${mono.style.fontFamily}`
const WHITE = [0, 2, 4, 5, 7, 9, 11]
const BLACK: [number, number][] = [[1, 0.65], [3, 1.65], [6, 3.65], [8, 4.65], [10, 5.65]]
const BASE = 48 // C3

function setup(c: HTMLCanvasElement) {
  const r = window.devicePixelRatio || 1
  const w = c.clientWidth
  const h = c.clientHeight
  if (c.width !== Math.round(w * r) || c.height !== Math.round(h * r)) {
    c.width = Math.round(w * r)
    c.height = Math.round(h * r)
  }
  const g = c.getContext("2d")!
  g.setTransform(r, 0, 0, r, 0, 0)
  g.clearRect(0, 0, w, h)
  g.font = FONT
  g.textAlign = "center"
  return { g, w, h }
}

function drawKeys(c: HTMLCanvasElement, on: number[]) {
  const { g, w, h } = setup(c)
  const k = w / 15
  const key = (m: number, x: number, W: number, H: number, colour: string) => {
    g.fillStyle = on.includes(m) ? TOLD : colour
    g.beginPath()
    g.roundRect(x + 1, 0, W - 2, H - 1, [0, 0, 4, 4])
    g.fill()
    if (m % 12 === 0) {
      g.fillStyle = "#6b6963"
      g.fillText(name(m), x + W / 2, H - 10)
    }
  }
  for (let i = 0; i < 15; i++) key(BASE + 12 * Math.floor(i / 7) + WHITE[i % 7], i * k, k, h, "#dedcd5")
  for (let o = 0; o < 2; o++) for (const [semi, x] of BLACK) key(BASE + 12 * o + semi, (o * 7 + x) * k, k * 0.7, h * 0.6, "#0c0c0b")
}

function drawSpectrum(c: HTMLCanvasElement, t: number, spec: Uint8Array | undefined, on: number[]) {
  const { g, w, h } = setup(c)
  const X = (f: number) => (w * Math.log(f / 60)) / Math.log(5000 / 60)
  for (const f of [100, 200, 400, 800, 1600, 3200]) {
    g.strokeStyle = INK.grid
    g.beginPath()
    g.moveTo(X(f), 0)
    g.lineTo(X(f), h - 18)
    g.stroke()
    g.fillStyle = INK.axis
    g.fillText(w < 420 ? String(f) : `${f} Hz`, X(f), h - 5)
  }
  for (const m of on) {
    g.strokeStyle = TOLD
    g.lineWidth = 2
    g.beginPath()
    g.moveTo(X(hz(m)), 0)
    g.lineTo(X(hz(m)), h - 18)
    g.stroke()
  }
  if (!spec) return
  const frame = Math.min(song.frames - 1, Math.max(0, Math.round(t * song.fps))) * song.bands
  g.strokeStyle = HEARD
  g.lineWidth = 1.5
  g.beginPath()
  for (let b = 0; b < song.bands; b++) g.lineTo(((b + 0.5) / song.bands) * w, h - 20 - (h - 26) * Math.min(1, spec[frame + b] / 225))
  g.stroke()
}

function drawWave(c: HTMLCanvasElement, t: number, wave?: Int8Array) {
  const { g, w, h } = setup(c)
  g.strokeStyle = INK.grid
  g.beginPath()
  g.moveTo(0, h / 2)
  g.lineTo(w, h / 2)
  g.stroke()
  if (!wave) return
  const span = Math.round(0.025 * song.waveRate)
  let a = Math.max(0, Math.min(wave.length - span - 80, Math.round(t * song.waveRate) - span / 2))
  // start on a rising edge, the way a scope triggers, so the wave holds still
  for (let i = 1; i < 60; i++)
    if (wave[a + i - 1] < 0 && wave[a + i] >= 0) {
      a += i
      break
    }
  g.strokeStyle = HEARD
  g.lineWidth = 1.5
  g.beginPath()
  for (let i = 0; i < span; i++) g.lineTo((i / (span - 1)) * w, h / 2 - (wave[a + i] / 127) * (h / 2 - 4))
  g.stroke()
}

function drawRoll(c: HTMLCanvasElement, t: number) {
  const { g, w, h } = setup(c)
  const lo = 58
  const row = h / 15
  for (const [a, d, chord] of notes) {
    g.fillStyle = t >= a && t < a + d ? TOLD : a < t ? "rgba(241,240,236,0.22)" : "rgba(241,240,236,0.6)"
    for (const m of chord) g.fillRect((a / song.seconds) * w, h - (m - lo + 1) * row, Math.max(1.5, (d / song.seconds) * w - 1), row - 1)
  }
  g.fillStyle = HEARD
  g.fillRect((t / song.seconds) * w, 0, 1.5, h)
}

export default function MotorSong() {
  const video = useRef<HTMLVideoElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const keys = useRef<HTMLCanvasElement>(null)
  const spec = useRef<HTMLCanvasElement>(null)
  const wave = useRef<HTMLCanvasElement>(null)
  const roll = useRef<HTMLCanvasElement>(null)
  const noteText = useRef<HTMLSpanElement>(null)
  const amps = useRef<HTMLSpanElement>(null)
  const ready = useVideoReady(video)
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(true)

  useEffect(() => {
    const v = video.current
    const el = box.current
    if (!v || !el) return
    let spectrum: Uint8Array | undefined
    let sound: Int8Array | undefined
    let asked = false

    const draw = () => {
      const t = v.currentTime
      const n = noteAt(t)
      const on = n?.[2] ?? []
      drawKeys(keys.current!, on)
      drawSpectrum(spec.current!, t, spectrum, on)
      drawWave(wave.current!, t, sound)
      drawRoll(roll.current!, t)
      noteText.current!.textContent = on.map(name).join(" + ")
      amps.current!.textContent = n ? `${n[3].toFixed(1)} A` : ""
    }
    const stopWatching = watchVideoTime(v, draw)
    const sizes = new ResizeObserver(draw)
    sizes.observe(el)

    const near = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting || asked) return
        asked = true
        fetch(`${MOTOR_ASSETS}/song.bin`)
          .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
          .then((b) => {
            const split = song.frames * song.bands
            spectrum = new Uint8Array(b, 0, split)
            sound = new Int8Array(b, split)
            draw()
          })
          .catch(() => {
            asked = false
          })
      },
      { rootMargin: "800px 0px" },
    )
    near.observe(el)
    const seen = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) v.play().catch(() => {})
        else v.pause()
      },
      { threshold: 0.3 },
    )
    seen.observe(el)
    return () => {
      stopWatching()
      sizes.disconnect()
      near.disconnect()
      seen.disconnect()
    }
  }, [])

  const seek = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    if (video.current) video.current.currentTime = ((e.clientX - r.left) / r.width) * song.seconds
  }

  const button =
    "flex h-9 w-9 items-center justify-center rounded-full bg-background/80 backdrop-blur transition-colors hover:text-signal"
  const reading = cn(mono.className, "text-[11px] tabular-nums")

  return (
    <figure>
      <div ref={box} className="rounded-2xl bg-card p-4 md:p-6">
        <div className="grid gap-5 md:grid-cols-2 md:gap-8">
          <div className="relative overflow-hidden rounded-xl bg-black">
            <video
              ref={video}
              src={`${MOTOR_ASSETS}/video/song.mp4`}
              poster={`${MOTOR_ASSETS}/video/song.jpg`}
              muted={muted}
              loop
              playsInline
              preload="none"
              aria-label="The motor on the bench playing Thunderstruck"
              className="block aspect-[16/10] w-full object-cover md:aspect-square md:h-full"
              onPlay={() => {
                setPlaying(true)
                trackEvent.videoPlay(MOTOR_SLUG, "song.mp4")
              }}
              onPause={() => setPlaying(false)}
            />
            <PosterCover src={`${MOTOR_ASSETS}/video/song.jpg`} ready={ready} />
            <div className="absolute bottom-3 right-3 flex gap-2">
              <button type="button" onClick={() => (playing ? video.current?.pause() : video.current?.play())} aria-label={playing ? "Pause" : "Play"} className={button}>
                {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              </button>
              <button type="button" onClick={() => setMuted((m) => !m)} aria-label={muted ? "Turn sound on" : "Mute"} className={button}>
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="flex min-w-0 flex-col gap-4 md:gap-5">
            <div>
              <div className="mb-2 flex items-baseline justify-between gap-3">
                <Label>Notes it was told to play</Label>
                <span className={cn(reading, "flex shrink-0 gap-3 whitespace-nowrap")} style={{ color: TOLD }}>
                  <span ref={noteText} />
                  <span ref={amps} />
                </span>
              </div>
              <canvas ref={keys} className="block h-[84px] w-full md:h-[124px]" role="img" aria-label="Piano keyboard lighting up the notes being played" />
            </div>
            <div>
              <Label className="mb-1 block">What the microphone heard</Label>
              <canvas ref={wave} className="block h-[46px] w-full md:h-[72px]" role="img" aria-label="Sound wave the microphone recorded" />
            </div>
            <div className="relative h-[120px] md:h-auto md:min-h-[120px] md:flex-1">
              <canvas ref={spec} className="absolute inset-0 h-full w-full" role="img" aria-label="Spectrum of the sound, by pitch" />
            </div>
          </div>
        </div>

        <div className="mt-5 border-t border-foreground/10 pt-4 md:mt-6">
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <Label>Thunderstruck</Label>
            <Label>Click to skip around</Label>
          </div>
          <canvas ref={roll} onClick={seek} className="block h-[60px] w-full cursor-pointer md:h-[84px]" role="img" aria-label="Every note in the clip, in order" />
        </div>
      </div>
      <figcaption className="mt-3 text-sm leading-relaxed text-foreground/70">
        The motor playing the start of Thunderstruck by AC/DC. There is no speaker, so all of the sound is coming from the motor.
      </figcaption>
    </figure>
  )
}
