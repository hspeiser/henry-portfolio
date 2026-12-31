import { MOTOR_ASSETS } from "@/lib/motor"

// Every joint motor in a Unitree G1+ (25: neck 2, arms 5 each, waist 1, legs 6 each, from unitree.com/G1plus).
// Positions are by eye from their cutaway picture, in the photo's 800 x 800 pixels.

type Side = "left" | "right" | "top" | "bottom" // which side of the words the arrow leaves from
type Note = [words: string, x: number, y: number, leaves: Side, toX: number, toY: number]

const NOTES: Note[] = [
  // far arm
  ["here", 318, -42, "bottom", 427, 120],
  ["and here", 418, -42, "bottom", 502, 112],
  ["also here", 545, -42, "bottom", 527, 98],
  ["here too", 668, -42, "bottom", 557, 88],
  ["here", 412, 192, "top", 450, 158],
  // near arm
  ["and here", 790, -42, "bottom", 536, 200],
  ["here", 785, 232, "left", 648, 192],
  ["and here", 785, 278, "left", 674, 224],
  ["also here", 770, 324, "left", 616, 250],
  ["here too", 735, 370, "left", 566, 272],
  // neck
  ["here", 800, 140, "left", 674, 114],
  ["also here", 795, 186, "left", 655, 146],
  // waist
  ["and here", 680, 416, "left", 440, 288],
  // raised leg
  ["here", 270, -10, "bottom", 243, 100],
  ["and here", 150, 0, "bottom", 205, 84],
  ["here", 90, 190, "right", 182, 114],
  ["also here", 130, 246, "right", 342, 196],
  ["here too", 110, 296, "right", 340, 236],
  ["and here", 150, 346, "right", 384, 264],
  // standing leg
  ["here", 230, 400, "right", 402, 346],
  ["and here", 640, 466, "left", 462, 340],
  ["also here", 620, 516, "left", 462, 390],
  ["here", 270, 500, "right", 402, 530],
  ["here too", 260, 590, "right", 418, 606],
  ["and one more", 625, 640, "left", 446, 622],
]

const RED = "#d93a20"

function start([words, x, y, leaves]: Note): [number, number] {
  const half = words.length * 6.6 + 8
  if (leaves === "left") return [x - half, y]
  if (leaves === "right") return [x + half, y]
  return [x, y + (leaves === "top" ? -18 : 18)]
}

export default function RobotActuators() {
  return (
    <figure>
      <div className="overflow-hidden rounded-2xl bg-[#e9e8e3]">
        <svg viewBox="0 -75 860 865" className="block h-auto w-full" role="img" aria-label="A Unitree G1+ humanoid robot in a high kick, with an arrow pointing at each of its 25 joint motors">
          <defs>
            <marker id="here-tip" viewBox="0 0 10 10" refX={8} refY={5} markerWidth={6} markerHeight={6} orient="auto-start-reverse">
              <path d="M0,0.5 L9.5,5 L0,9.5 Z" fill={RED} />
            </marker>
          </defs>
          <image href={`${MOTOR_ASSETS}/photos/unitree-g1-plus.webp`} width={800} height={800} style={{ mixBlendMode: "multiply" }} />
          {NOTES.map((n, i) => {
            const [x0, y0] = start(n)
            const [, , , , x1, y1] = n
            // a slight bend, so it looks drawn on
            const bend = i % 2 ? 0.09 : -0.09
            const cx = (x0 + x1) / 2 - (y1 - y0) * bend
            const cy = (y0 + y1) / 2 + (x1 - x0) * bend
            const d = `M${x0},${y0} Q${cx.toFixed(1)},${cy.toFixed(1)} ${x1},${y1}`
            return (
              <g key={i}>
                <path d={d} fill="none" stroke="#e9e8e3" strokeWidth={6} strokeOpacity={0.75} />
                <path d={d} fill="none" stroke={RED} strokeWidth={2.75} markerEnd="url(#here-tip)" />
              </g>
            )
          })}
          {NOTES.map(([words, x, y], i) => (
            <text key={i} x={x} y={y + 9} textAnchor="middle" fontSize={27} fontWeight={600} fill="#141413" stroke="#e9e8e3" strokeWidth={6} paintOrder="stroke" strokeLinejoin="round">
              {words}
            </text>
          ))}
          <text x={40} y={716} fontSize={124} fontWeight={600} letterSpacing={-5} fill={RED}>
            25
          </text>
          <text x={44} y={756} fontSize={27} fontWeight={600} fill="#141413">
            motors in one robot
          </text>
        </svg>
      </div>
      <figcaption className="mt-3 text-sm leading-relaxed text-foreground/70">
        A Unitree G1+. The basic version has 25 joint motors and the top one has up to 45. Photo from Unitree.
      </figcaption>
    </figure>
  )
}
