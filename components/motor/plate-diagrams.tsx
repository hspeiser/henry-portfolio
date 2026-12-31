import { INK } from "@/components/motor/charts"
import { Label, mono } from "@/components/notebook"
import { cn } from "@/lib/utils"

// Drawings of what I planned next to what I ended up with. They sit beside the text that explains them.

const STEEL = "#8d8b85"
const TEXT = "rgba(241,240,236,0.6)"

function Pair({ title, wanted, got, note }: { title: string; wanted: React.ReactNode; got: React.ReactNode; note: string }) {
  return (
    <figure className="rounded-2xl bg-card p-4 md:p-6">
      <p className="mb-5 text-lg font-medium leading-snug tracking-[-0.01em] md:text-xl">{title}</p>
      <div className="grid grid-cols-2 gap-4 md:gap-6">
        <div>
          <Label className="mb-2 block">What I wanted</Label>
          {wanted}
        </div>
        <div>
          <Label className="mb-2 block text-signal">What happened</Label>
          {got}
        </div>
      </div>
      <figcaption className="mt-4 text-sm leading-relaxed text-foreground/60">{note}</figcaption>
    </figure>
  )
}

const PLATES = [0, 1, 2, 3, 4, 5]
const plateY = (i: number) => 8 + i * 27

function Plates({ shorted }: { shorted?: boolean }) {
  const loop = shorted ? INK.measured : INK.second
  return (
    <svg
      viewBox="0 0 200 200"
      className={cn(mono.className, "h-auto w-full")}
      role="img"
      aria-label={shorted ? "Plates touching each other, with one big loop of current through all of them" : "Plates separated by epoxy, with a small loop of current in each one"}
    >
      <style>{`@media (prefers-reduced-motion: no-preference){.eddy{animation:eddy 1.4s linear infinite}}@keyframes eddy{to{stroke-dashoffset:-20}}`}</style>
      <rect x={4} y={8} width={150} height={plateY(5) + 11} fill="rgba(232,193,74,0.16)" />
      {PLATES.map((i) => (
        <rect key={i} x={4} y={plateY(i)} width={150} height={19} fill={STEEL} fillOpacity={0.42} />
      ))}
      {shorted
        ? [
            [30, 0],
            [118, 1],
            [58, 2],
            [96, 3],
            [24, 4],
          ].map(([x, i]) => <rect key={i} x={x} y={plateY(i) + 18} width={16} height={10} fill={STEEL} />)
        : null}
      {shorted ? (
        <rect className="eddy" x={14} y={plateY(0) + 8} width={130} height={plateY(5) - plateY(0) + 3} rx={12} fill="none" stroke={loop} strokeWidth={2.5} strokeDasharray="6 4" />
      ) : (
        PLATES.map((i) => (
          <rect key={i} className="eddy" x={12} y={plateY(i) + 5} width={134} height={9} rx={4.5} fill="none" stroke={loop} strokeWidth={1.5} strokeDasharray="6 4" />
        ))
      )}
      <path d={`M154,${plateY(0) + 9} H176 V72 M154,${plateY(5) + 9} H176 V92`} fill="none" stroke={TEXT} strokeWidth={1.25} />
      <circle cx={176} cy={82} r={10} fill="none" stroke={shorted ? INK.measured : TEXT} strokeWidth={1.5} />
      <text x={176} y={86} fontSize={11} textAnchor="middle" fill={shorted ? INK.measured : TEXT}>
        Ω
      </text>
      <text x={0} y={194} fontSize={11} fill={shorted ? INK.measured : TEXT}>
        {shorted ? "meter beeps" : "no beep"}
      </text>
    </svg>
  )
}

export function PlateLeak() {
  return (
    <Pair
      title="The glue was supposed to keep the plates apart."
      wanted={<Plates />}
      got={<Plates shorted />}
      note="The end of a tooth, with 6 of the 30 plates drawn. The dashed lines are wasted current. I only know the top and bottom plates connect, so where they touch is a guess."
    />
  )
}

// To scale: 6 units to a millimetre.
function Stack({ mm, short }: { mm: number; short?: boolean }) {
  const s = 6
  const full = 25.4 * s
  const h = mm * s
  const top = 10 + (full - h) / 2
  const n = Math.round(mm / 0.763)
  return (
    <svg viewBox="0 0 200 200" className={cn(mono.className, "h-auto w-full")} role="img" aria-label={`A magnet 25.4 mm tall beside a ${mm} mm stack of plates`}>
      <rect x={4} y={10} width={20} height={full} fill={INK.second} fillOpacity={0.6} />
      {short && (
        <>
          <rect x={34} y={10} width={120} height={full} fill={INK.measured} fillOpacity={0.12} />
          <rect x={34} y={10} width={120} height={full} fill="none" stroke={INK.measured} strokeWidth={1.25} strokeDasharray="4 3" />
        </>
      )}
      {Array.from({ length: n }, (_, i) => (
        <rect key={i} x={34} y={top + (i * h) / n} width={120} height={h / n - 1} fill={STEEL} />
      ))}
      <text x={0} y={194} fontSize={11} fill={short ? INK.measured : TEXT}>
        {short ? "22.9 mm, 30 plates" : "25.4 mm of steel"}
      </text>
    </svg>
  )
}

export function StackHeight() {
  return (
    <Pair
      title="I ended up with 10 percent less steel than I simulated."
      wanted={<Stack mm={25.4} />}
      got={<Stack mm={22.9} short />}
      note="Drawn to scale. The blue bar is a magnet, 25.4 mm tall."
    />
  )
}
