// Content for the rocket page. Kept apart from lib/projects.ts because this project gets its own layout.

import type { ExplodeStage, MotorPhoto } from "@/lib/motor"

export const ROCKET_ASSETS = "/rocket"

export const ROCKET_SLUG = "custom-rocket"

export const a1Stages: ExplodeStage[] = [
  {
    id: "whole",
    kicker: "Keep scrolling",
    title: "The A1 motor",
    body: "An aluminum tube 1.5 inches across with a nozzle on one end and a cap on the other. Nothing is glued. Everything is held in by snap rings, so the case can be cleaned out and used again.",
    callouts: [
      { id: "w-case", pick: "^casing", label: "Aluminum case", side: "up", at: "rim" },
      { id: "w-nozzle", pick: "^nozzle", label: "Nozzle", side: "right" },
    ],
  },
  {
    id: "nozzle",
    kicker: "Back end",
    title: "Nozzle and snap rings",
    body: "The nozzle is converging-diverging, with a 0.17 inch throat. An O-ring in its groove seals it to the tube, and an internal snap ring behind it takes the push. The one external snap ring clips around the outside of the case. Ours ended up 3D printed in steel, because aluminum ones melted.",
    callouts: [
      { id: "n-nozzle", pick: "^nozzle", label: "Nozzle and O-ring", side: "up", at: "rim" },
      { id: "n-ring", pick: "^snapring_int_2", label: "Internal snap ring", side: "up", at: "rim" },
      { id: "n-ext", pick: "^snapring_ext", label: "External snap ring", side: "up", at: "rim" },
    ],
  },
  {
    id: "cap",
    kicker: "Front end",
    title: "The back cap",
    body: "The front is sealed by what we called the back cap. It's basically a nozzle without the hole, with one O-ring and an internal snap ring of its own.",
    callouts: [
      { id: "c-cap", pick: "^bulkhead", label: "Back cap and O-ring", side: "up", at: "rim" },
    ],
  },
  {
    id: "liner",
    kicker: "Inside the case",
    title: "A phenolic liner",
    body: "The propellant burns at well over a thousand degrees and aluminum melts a lot lower than that. A phenolic tube between them protects the case just long enough for the burn to finish.",
    callouts: [
      { id: "l-liner", pick: "^liner", label: "Phenolic liner", side: "up", at: "rim" },
      { id: "l-case", pick: "^casing", label: "Case", side: "left", at: "rim" },
    ],
  },
  {
    id: "grain",
    kicker: "The propellant",
    title: "76 grams of APCP",
    body: "Ammonium perchlorate, aluminum powder and HTPB resin, packed into the liner and cured for 48 hours. The 0.3 inch hole down the middle lets it burn from the inside out, so the burning area grows and the thrust goes up as it burns.",
    callouts: [
      { id: "g-grain", pick: "^grain", label: "APCP grain, 3.8 in", side: "up", at: "rim" },
      { id: "g-liner", pick: "^liner", label: "Phenolic liner", side: "left", at: "rim" },
    ],
  },
  {
    id: "fire",
    kicker: "Assembled",
    title: "151 newton-seconds",
    body: "Put back together it's a G class motor. The flame here follows the thrust curve from our openMotor simulation. It burns for about 1.7 seconds and climbs to over 130 newtons right before it burns out.",
    callouts: [{ id: "f-nozzle", pick: "^nozzle", label: "1.68 s burn", side: "up", at: "rim" }],
  },
]


// Note positions are fractions of the cropped image. x,y is the thing, lx,ly is where the label sits.
export const photos: Record<string, MotorPhoto> = {
  knsbPot: {
    file: "knsb-pot",
    w: 1800,
    h: 1752,
    alt: "Melted sugar propellant being stirred in a pot on a hot plate",
    caption: "KNSB is potassium nitrate and sorbitol, which is basically powdered sugar. You melt it down until it pours.",
  },
  knsbCast: {
    file: "knsb-cast",
    w: 1530,
    h: 1776,
    alt: "A PVC tube of cast propellant standing on a black printed base",
    caption: "Poured into a PVC tube on a printed base. The rod goes through the middle so the grain has a hole down the center.",
  },
  petgBefore: {
    file: "petg-before",
    w: 1800,
    h: 1535,
    alt: "A white 3D printed nozzle held up before firing",
    caption: "A 3D printed PETG nozzle before the fire.",
  },
  petgAfter: {
    file: "petg-after",
    w: 1800,
    h: 1440,
    alt: "The same nozzle after firing, melted open and black inside",
    caption: "The same nozzle after. It melted almost instantly, but it looked good while it lasted.",
  },
  standV1: {
    file: "stand-v1",
    w: 1800,
    h: 1824,
    alt: "The first black 3D printed thrust stand with a load cell",
    caption: "The first thrust stand. Every part is printed and held together with M4 bolts.",
  },
  standBroken: {
    file: "stand-broken",
    w: 2000,
    h: 1500,
    alt: "The motor holder of the first stand held up after the load cell snapped",
    caption: "What was left after test 4. The motor blew out the back and the load cell snapped in half.",
  },
  standV2: {
    file: "stand-v2",
    w: 1696,
    h: 2000,
    alt: "The second white thrust stand with a load cell and amplifier board",
    caption: "Version two, printed thicker in PETG after the first one broke.",
    notes: [
      { x: 0.46, y: 0.26, lx: 0.04, ly: 0.1, label: "Motor goes in here" },
      { x: 0.45, y: 0.52, lx: 0.04, ly: 0.62, label: "Load cell" },
      { x: 0.83, y: 0.42, lx: 0.96, ly: 0.2, label: "Amplifier to the Pico" },
    ],
  },
  igniterBoard: {
    file: "igniter-board",
    w: 1710,
    h: 1440,
    alt: "The igniter circuit board on a table next to a pack of 18650 batteries",
    caption: "The igniter board, getting tested off a 4 cell pack.",
    notes: [
      { x: 0.42, y: 0.62, lx: 0.06, ly: 0.9, label: "Pico and radio" },
      { x: 0.82, y: 0.66, lx: 0.96, ly: 0.92, label: "18650 cells" },
    ],
  },
  igniterPair: {
    file: "igniter-pair",
    w: 2000,
    h: 1500,
    alt: "Two finished igniter boxes held up with rubber bands and red safety switches",
    caption: "Both ends of the igniter. Nuclear launch style safety switches, held on with rubber bands.",
  },
  igniterPcb: {
    file: "igniter-pcb",
    w: 1114,
    h: 1530,
    alt: "The igniter circuit board layout with the words Not a Detonator on the silkscreen",
    caption: "The board layout. Very important silkscreen.",
  },
  firstRocketScale: {
    file: "first-rocket-scale",
    w: 1500,
    h: 2000,
    alt: "A small black 3D printed rocket standing on a kitchen scale",
    caption: "Our first rocket, fully 3D printed, with a sugar motor in the back.",
  },
  firstRocketMelted: {
    file: "first-rocket-melted",
    w: 1656,
    h: 1752,
    alt: "The back of the printed rocket melted and crumpled after the flight",
    caption: "It flew, and then the back of it melted. Plastic and rocket motors don't mix.",
  },
  apcpPpe: {
    file: "apcp-ppe",
    w: 2000,
    h: 1500,
    alt: "Het in a respirator, goggles and gloves mixing propellant at the bench",
    caption: "Het mixing APCP. The resin fumes are nasty, so respirator, goggles and gloves every time.",
  },
  coring: {
    file: "coring",
    w: 1724,
    h: 2000,
    alt: "A red propellant tube clamped in a drill press with a rod through the center",
    caption: "Once the grain cures, we line the coring rod up in the drill press to pull it out.",
  },
  oversizedNozzle: {
    file: "oversized-nozzle",
    w: 1200,
    h: 1500,
    alt: "The oversized aluminum nozzle held in a hand",
    caption: "The first aluminum nozzle, drawn twice the size it should have been.",
  },
  nozzlePair: {
    file: "nozzle-pair",
    w: 2000,
    h: 1357,
    alt: "The right size aluminum nozzle shown twice, once from the inlet side and once from the exit side",
    caption: "The right size nozzle from both ends.",
    notes: [
      { x: 0.27, y: 0.38, lx: 0.06, ly: 0.9, label: "Inlet, faces the grain" },
      { x: 0.57, y: 0.33, lx: 0.94, ly: 0.9, label: "Exit" },
    ],
  },
  oversizedFace: {
    file: "oversized-face",
    w: 1765,
    h: 2000,
    alt: "The inside face of the oversized nozzle coated in black residue",
    caption: "The inside of the oversized nozzle after its fire.",
  },
  alMelted: {
    file: "al-melted",
    w: 1800,
    h: 1584,
    alt: "The right size aluminum nozzle with a hole melted through the throat",
    caption: "The right size nozzle worked, for about half a second. Then it melted a hole straight through.",
    notes: [{ x: 0.61, y: 0.49, lx: 0.94, ly: 0.12, label: "Melted throat" }],
  },
  steelNozzle: {
    file: "steel-nozzle",
    w: 1656,
    h: 1439,
    alt: "A grey 3D printed steel nozzle held in a hand",
    caption: "The fix. Machining steel would have cost hundreds, so we found a company that 3D prints it.",
  },
  steelAfter: {
    file: "steel-after",
    w: 1530,
    h: 1392,
    alt: "The steel nozzle after a fire, black with residue but intact",
    caption: "The steel nozzle after a full burn. Dirty, but the throat is still the right size.",
  },
  weighBefore: {
    file: "weigh-before",
    w: 1483,
    h: 2000,
    alt: "The loaded motor standing on a scale reading 261.4 grams",
    caption: "Weighing the motor before a fire, 261.4 g.",
  },
  weighAfter: {
    file: "weigh-after",
    w: 1534,
    h: 2000,
    alt: "The empty motor parts on a scale reading 188.5 grams",
    caption: "And after, 188.5 g. The difference is the propellant that came out the back.",
  },
  flatlay: {
    file: "flatlay",
    w: 2000,
    h: 908,
    alt: "All the motor parts laid out on a white sheet next to the rocket",
    caption: "Everything that goes into the motor, laid out the morning of the launch.",
    notes: [
      { x: 0.43, y: 0.66, lx: 0.2, ly: 0.94, label: "Aluminum case" },
      { x: 0.6, y: 0.67, lx: 0.8, ly: 0.94, label: "Phenolic liner" },
      { x: 0.36, y: 0.74, lx: 0.06, ly: 0.5, label: "O-rings and snap rings" },
      { x: 0.47, y: 0.38, lx: 0.46, ly: 0.08, label: "Nozzles and back caps" },
    ],
  },
  motorMount: {
    file: "motor-mount",
    w: 1566,
    h: 1776,
    alt: "A 3D printed motor mount with the aluminum motor sitting inside",
    caption: "The motor mount we printed to replace the kit's wooden rings.",
  },
  chuteElectronics: {
    file: "chute-electronics",
    w: 1800,
    h: 1992,
    alt: "A Pico, wires and a small servo laid out for the recovery system",
    caption: "The recovery electronics before they went in the tube.",
    notes: [
      { x: 0.3, y: 0.55, lx: 0.06, ly: 0.32, label: "Pico" },
      { x: 0.33, y: 0.88, lx: 0.72, ly: 0.72, label: "Servo that pops the nose cone" },
    ],
  },
  rocketAssembled: {
    file: "rocket-assembled",
    w: 1744,
    h: 2000,
    alt: "The finished white rocket standing on the bench the day before launch",
    caption: "The rocket the day before launch.",
  },
  rocketCar: {
    file: "rocket-car",
    w: 2000,
    h: 1500,
    alt: "A toy RC car with a rocket motor strapped to its roof",
    caption: "An RC car with the motor taken out and a rocket motor strapped on top.",
  },
  rocketCarScale: {
    file: "rocket-car-scale",
    w: 1080,
    h: 1440,
    alt: "The rocket car with its motor loaded sitting on a kitchen scale",
    caption: "Weighing it before the run.",
  },
}

export const specs = [
  { label: "Motor", value: "A1, G class" },
  { label: "Total impulse", value: "150 N·s measured, 151 simulated" },
  { label: "Peak thrust", value: "128 N measured, 133 simulated" },
  { label: "Burn time", value: "1.7 s" },
  { label: "Propellant", value: "APCP, 70 AP · 10 Al · 17.4 HTPB · 2.6 MDI" },
  { label: "Grain", value: "BATES, 1.0 in OD, 0.3 in core, 3.9 in long" },
  { label: "Propellant mass", value: "76 g cast, 73 g burned on the scale" },
  { label: "Nozzle", value: "3D printed steel, 0.17 in throat, 0.42 in exit" },
  { label: "Case", value: "1.5 in aluminum tube, O-rings, snap rings" },
  { label: "Chamber pressure", value: "about 990 psi peak, simulated" },
  { label: "Specific impulse", value: "about 210 s, from the weighed burn" },
  { label: "Thrust stand", value: "Load cell, HX711, Pico, about 90 readings a second" },
]

export const lessons = [
  {
    title: "Measure everything",
    body: "Before the thrust stand we were guessing. Once we had a load cell under every fire, each failure told us exactly what went wrong and when.",
  },
  {
    title: "The nozzle is the hard part",
    body: "The propellant was the scary part, but the nozzle is what kept failing. Plastic melted, aluminum melted, and only steel lasted a full burn.",
  },
  {
    title: "Check the CAD twice",
    body: "We spent a whole test day on a nozzle that was twice the right size, and ordered snap rings for the wrong diameter. Both were fine in the drawing and wrong in real life.",
  },
  {
    title: "Write down every run",
    body: "Production run 5 went fine, but we skipped a ton of steps. After that we kept notes and a checklist for every motor, which is how this page exists.",
  },
  {
    title: "Test the electronics too",
    body: "The wireless igniter worked every time on the bench and failed at the launch, probably because one end was sitting in the grass. And the flight logger filled itself up before the flight.",
  },
  {
    title: "The sim was right",
    body: "openMotor said 151 newton-seconds and we measured 150. Once the hardware stopped failing, the simulation matched almost perfectly.",
  },
]
