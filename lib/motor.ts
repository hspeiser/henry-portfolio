// Content for the custom motor page. Kept apart from lib/projects.ts because
// this project gets its own layout.

// Local while the page is being built. Swap for the R2 folder once uploaded.
export const MOTOR_ASSETS = "/motor"

export const MOTOR_SLUG = "custom-motor"

export type Callout = {
  id: string
  pick: string // regex over part names in the GLB
  label: string
  side: "left" | "right" | "up"
  alignMobileLeft?: boolean
  at?: "center" | "top" | "rim"
}

export type ExplodeStage = {
  id: string
  kicker: string
  title: string
  body: string
  callouts: Callout[]
}

export const explodeStages: ExplodeStage[] = [
  {
    id: "whole",
    kicker: "Keep scrolling",
    title: "One outrunner, 82 mm across",
    body: "In an outrunner the outside spins and the inside stays put. The dark steel can is the rotor. The coils sit still in the middle.",
    callouts: [
      { id: "w-can", pick: "^backiron$", label: "Rotor can", side: "up", at: "rim" },
      { id: "w-shaft", pick: "^shaft$", label: "Output shaft", side: "right", at: "top" },
    ],
  },
  {
    id: "rotor",
    kicker: "Rotor off",
    title: "The part that spins",
    body: "A steel can, an aluminum face plate and a steel shaft, bolted together. It slides over the stator and leaves 1.2 mm of air between the magnets and the teeth. A bigger gap loses torque and a smaller one risks the magnets rubbing.",
    callouts: [
      { id: "r-face", pick: "^faceplate$", label: "Face plate", side: "up", at: "rim" },
      { id: "r-screw", pick: "^screwface", label: "Six screws into the can", side: "up", at: "top" },
      { id: "r-stator", pick: "^coil_", label: "Stator stays put", side: "left" },
    ],
  },
  {
    id: "magnets",
    kicker: "Inside the can",
    title: "14 magnets",
    body: "Fourteen N42SH bar magnets, one inch long, alternating north and south. They are flat and the can is round, so each magnet sits in its own machined pocket. The steel behind them carries the field from one magnet to the next.",
    callouts: [
      { id: "m-n", pick: "^mag_\\d+_N$", label: "North faces in", side: "right" },
      { id: "m-s", pick: "^mag_\\d+_S$", label: "South faces in", side: "left" },
      { id: "m-can", pick: "^backiron$", label: "Back iron", side: "up", at: "rim" },
    ],
  },
  {
    id: "coils",
    kicker: "The stator",
    title: "12 coils, 240 turns",
    body: "Twelve teeth with 20 turns each of 21 AWG magnet wire, all wound by hand. Four coils in series make a phase and the three phases meet in a star. With 12 slots and 14 poles the teeth never all line up with magnets at once, which keeps the cogging low.",
    callouts: [
      { id: "c-coil", pick: "^coil_", label: "20 turns, 21 AWG", side: "right" },
      { id: "c-tooth", pick: "^lam_29$", label: "12 teeth", side: "left", at: "top" },
    ],
  },
  {
    id: "lams",
    kicker: "The core",
    title: "A stack of thin steel",
    body: "The core is 30 steel plates, each 0.76 mm thick, laser cut and glued one on top of the next. A solid block would also carry the field, but the changing field would drive currents through it and heat it up. Thin plates that are insulated from each other keep those currents small.",
    callouts: [
      { id: "l-plate", pick: "^lam_[0-2]\\d$", label: "30 plates, 0.76 mm each", side: "up", at: "rim" },
      { id: "l-clamp", pick: "^p47$", label: "Clamp ring", side: "right", at: "rim" },
    ],
  },
  {
    id: "frame",
    kicker: "Everything else",
    title: "What holds it together",
    body: "An aluminum hub carries the stator on its outside and two bearings on its inside. The shaft runs through both. A small magnet on the back end of the shaft sits over the encoder board, which reads the rotor angle so the controller can time the coils.",
    callouts: [
      { id: "f-hub", pick: "^mount$", label: "Hub", side: "up", at: "rim" },
      { id: "f-bearing", pick: "^bearing_", label: "Two bearings", side: "right" },
      { id: "f-mag", pick: "^p67$", label: "Encoder magnet", side: "up" },
      { id: "f-enc", pick: "^enc_pcb$", label: "Encoder board", side: "left" },
    ],
  },
  {
    id: "spin",
    kicker: "Assembled",
    title: "Back together",
    body: "Around 100 parts in CAD, counting the fasteners. It took a month to go from loose plates to the first spin. The rest of this page is how I made it and how it compares to the simulation.",
    callouts: [],
  },
]

export type PhotoNote = { x: number; y: number; lx: number; ly: number; label: string }

export type MotorPhoto = {
  file: string
  w: number
  h: number
  alt: string
  caption?: string
  notes?: PhotoNote[]
}

// Note positions are fractions of the cropped image. x,y is the thing, lx,ly is where the label sits.
export const photos: Record<string, MotorPhoto> = {
  partsFlatlay: {
    file: "parts-flatlay",
    w: 1433,
    h: 2000,
    alt: "Machined motor parts laid out on a marble table",
    caption: "The machined parts the day they showed up.",
    notes: [
      { x: 0.45, y: 0.17, lx: 0.04, ly: 0.07, label: "Hub with a bearing pressed in" },
      { x: 0.71, y: 0.24, lx: 0.96, ly: 0.12, label: "A few loose plates" },
      { x: 0.4, y: 0.36, lx: 0.04, ly: 0.42, label: "Shaft" },
      { x: 0.7, y: 0.53, lx: 0.96, ly: 0.62, label: "Face plate" },
      { x: 0.38, y: 0.74, lx: 0.04, ly: 0.92, label: "Rotor can, 14 pockets inside" },
    ],
  },
  stackLoose: {
    file: "stack-loose",
    w: 2000,
    h: 847,
    alt: "A loose stack of steel stator plates on a printed alignment plug",
    caption: "The plates dry stacked on a 3D printed plug before gluing.",
  },
  firstPlate: {
    file: "first-plate",
    w: 2000,
    h: 1564,
    alt: "A single stator plate sitting on a green printed jig",
    caption: "The first plate on the gluing jig.",
    notes: [
      { x: 0.37, y: 0.45, lx: 0.96, ly: 0.64, label: "3D printed gluing jig" },
      { x: 0.28, y: 0.32, lx: 0.04, ly: 0.08, label: "PTFE tape so the epoxy doesn't stick to the jig" },
      { x: 0.5, y: 0.6, lx: 0.96, ly: 0.78, label: "First plate" },
    ],
  },
  stackClamped: {
    file: "stack-clamped",
    w: 2000,
    h: 1876,
    alt: "Glued stator stack clamped between printed plates with a bolt",
    caption: "The whole stack glued and bolted between two printed plates while the epoxy cures. The tan stuff sticking out is PTFE tape, so the epoxy doesn't stick to the 3D print and I can get the stack back out.",
    notes: [
      { x: 0.58, y: 0.43, lx: 0.96, ly: 0.14, label: "One bolt does all the clamping" },
      { x: 0.61, y: 0.61, lx: 0.96, ly: 0.78, label: "PTFE tape so the stack comes off the jig" },
      { x: 0.33, y: 0.5, lx: 0.04, ly: 0.3, label: "Structural epoxy between every plate" },
    ],
  },
  magnetJig: {
    file: "magnet-jig",
    w: 2000,
    h: 1895,
    alt: "Magnets being glued into the rotor can around a green printed plug",
    caption: "Gluing in the magnets. They pull toward each other, so a printed plug holds each one in its pocket until the epoxy sets.",
    notes: [
      { x: 0.4, y: 0.29, lx: 0.04, ly: 0.1, label: "14 magnets, one per pocket" },
      { x: 0.5, y: 0.55, lx: 0.96, ly: 0.36, label: "Printed plug pushes them outward" },
      { x: 0.29, y: 0.41, lx: 0.04, ly: 0.92, label: "Tape so the epoxy doesn't stick to the print" },
    ],
  },
  rotorMagnets: {
    file: "rotor-magnets",
    w: 2000,
    h: 1544,
    alt: "Finished rotor can with fourteen magnets bonded inside",
    caption: "The rotor with the plug removed and all 14 magnets bonded in.",
  },
  deburr: {
    file: "deburr",
    w: 2000,
    h: 1875,
    alt: "Rounding the corners of the stator stack by hand at a vise",
    caption: "Rounding the sharp corners on every tooth. Varnish doesn't stick to a sharp corner, so they have to come off first.",
  },
  coatingTests: {
    file: "coating-tests",
    w: 1304,
    h: 2000,
    alt: "Three test plates sprayed with teal insulating varnish on cardboard",
    caption: "Spare plates I used to test how thick the varnish needed to be. I also misread the cure temperature as 300 Celsius instead of 300 Fahrenheit. The oven only goes to 200 Celsius, so I ran it there and burned the varnish. Reading is hard.",
    notes: [{ x: 0.63, y: 0.42, lx: 0.6, ly: 0.585, label: "Burned and bubbled" }],
  },
  oven: {
    file: "oven",
    w: 2000,
    h: 1500,
    alt: "A toaster oven converted to a reflow oven with test plates inside",
    caption: "The reflow oven I built in high school from an old Black and Decker toaster oven, with bigger solid state relays and a thermocouple controller. I used it to hold the right temperature for curing the varnish.",
    notes: [
      { x: 0.86, y: 0.3, lx: 0.96, ly: 0.2, label: "Controller holding 200 °C" },
      { x: 0.37, y: 0.16, lx: 0.04, ly: 0.06, label: "Very important sign" },
      { x: 0.4, y: 0.39, lx: 0.04, ly: 0.74, label: "Varnish test plates" },
    ],
  },
  statorInOven: {
    file: "stator-in-oven",
    w: 2000,
    h: 1350,
    alt: "Teal varnished stator curing in the oven above a tray of circuit boards",
    caption: "The stator curing in the oven.",
  },
  coatedStator: {
    file: "coated-stator",
    w: 2000,
    h: 1813,
    alt: "Varnished stator with tape lining each slot",
    caption: "After varnish, with PTFE tape lining the slots. The wire cut through the tape at the corners.",
    notes: [
      { x: 0.19, y: 0.34, lx: 0.04, ly: 0.12, label: "PTFE tape slot liner" },
      { x: 0.36, y: 0.72, lx: 0.04, ly: 0.9, label: "Varnish on every outside face" },
      { x: 0.44, y: 0.42, lx: 0.96, ly: 0.28, label: "Bore has to stay clean to fit the hub" },
    ],
  },
  blackTape: {
    file: "black-tape",
    w: 2000,
    h: 2000,
    alt: "Stator with black electrical tape lining the slots",
    caption: "Second try. Two layers of electrical tape, cut into thinner strips so it wraps the corners.",
  },
  continuity: {
    file: "continuity",
    w: 2000,
    h: 1813,
    alt: "Checking a freshly wound coil against the stator with a multimeter",
    caption: "Checking each coil for a short to the stator right after winding it. If it beeps, the enamel got scraped and that tooth has to be redone.",
    notes: [
      { x: 0.1, y: 0.76, lx: 0.3, ly: 0.93, label: "Meter on continuity" },
      { x: 0.27, y: 0.28, lx: 0.04, ly: 0.1, label: "One probe on the wire" },
      { x: 0.54, y: 0.42, lx: 0.96, ly: 0.22, label: "First few teeth done" },
    ],
  },
  winding: {
    file: "winding",
    w: 2000,
    h: 1866,
    alt: "Stator being wound in a vise with labelled wire ends and a winding diagram on a laptop",
    caption: "Partway through winding. Every wire end gets a labeled tape flag so I know which coil and phase it belongs to.",
    notes: [
      { x: 0.15, y: 0.24, lx: 0.04, ly: 0.07, label: "Tally marks, because counting to 20 is hard" },
      { x: 0.89, y: 0.11, lx: 0.96, ly: 0.36, label: "Winding diagram" },
      { x: 0.7, y: 0.1, lx: 0.96, ly: 0.25, label: "A flag on every loose end" },
      { x: 0.49, y: 0.76, lx: 0.04, ly: 0.9, label: "20 turns on each tooth" },
    ],
  },
  wound: {
    file: "wound",
    w: 2000,
    h: 1733,
    alt: "Finished wound stator on a workbench",
    caption: "All twelve teeth wound with no shorts. It took around nine hours.",
  },
  bench: {
    file: "bench",
    w: 2000,
    h: 1385,
    alt: "Motor clamped to a bench and wired to a controller and power supply",
    caption: "The test setup. The motor is clamped to the bench and a laptop runs the test scripts.",
    notes: [
      { x: 0.78, y: 0.78, lx: 0.96, ly: 0.55, label: "The motor" },
      { x: 0.44, y: 0.55, lx: 0.3, ly: 0.82, label: "ODrive controller" },
      { x: 0.7, y: 0.48, lx: 0.96, ly: 0.3, label: "Regen clamp" },
      { x: 0.2, y: 0.43, lx: 0.04, ly: 0.64, label: "48 V supply" },
    ],
  },
}

// Simulation against the bench. Sim values are the FEMM run of the profile that got cut.
export const comparison: { what: string; sim: string; real: string; delta: string; note: string }[] = [
  { what: "Torque per amp", sim: "0.165 N·m/A", real: "0.145 N·m/A", delta: "−12%", note: "Peak phase amps. Follows directly from the flux." },
  { what: "Magnet flux linkage", sim: "15.6 mWb", real: "13.8 mWb", delta: "−11%", note: "The biggest difference. The real stack is 30 plates, shorter than the simulated one." },
  { what: "Phase resistance", sim: "0.281 Ω", real: "0.256 Ω", delta: "−9%", note: "My end turns are shorter than the model assumed." },
  { what: "Phase inductance", sim: "0.299 mH", real: "0.308 mH", delta: "+3%", note: "Close, so the turn count is right." },
  { what: "Speed per volt", sim: "50.5 rpm/V", real: "57.3 rpm/V", delta: "+13%", note: "Less flux means it spins faster on the same voltage." },
  { what: "Torque droop at high current", sim: "−1.4%", real: "−1.5%", delta: "match", note: "The steel is not saturating, same as the simulation." },
  { what: "Cogging, peak to peak", sim: "9 mN·m", real: "39 mN·m", delta: "4×", note: "The extra comes at 12, 14, 24 and 28 per turn, from parts that aren't identical." },
  { what: "Drag at 1,000 rpm", sim: "not modelled", real: "14 W", delta: "new", note: "Loss in the thick mild steel plates." },
]

export const lessons: { title: string; body: string }[] = [
  { title: "Surface prep before epoxy", body: "Epoxy doesn't do anything on metal that hasn't been surface prepped first." },
  { title: "PTFE tape doesn't protect corners", body: "It is not good at protecting wire from a sharp corner. The wire goes right through it." },
  { title: "Varnish doesn't stick to sharp corners", body: "You have to Dremel the corners down before the varnish will stay on and actually protect anything. One coat was also too thin, so I recoated it several times." },
  { title: "One layer of tape isn't enough", body: "Electrical tape needs two layers, cut into thinner strips so it wraps the corners." },
  { title: "Counting to 20 is hard", body: "When you are trying to do 20 turns you end up arguing with yourself about whether you are on 15 or 16. Eventually you just undo it and do it again. Then you make a mistake and undo it again." },
  { title: "Epoxy doesn't insulate the plates", body: "I measured continuity from the top plate to the bottom plate after gluing. The epoxy held the stack together but didn't isolate the plates like I thought it would." },
  { title: "Fit takes several passes", body: "I had to turn the hub down on a lathe multiple times before the stator would fit over it." },
]

// Measured on the bench unless it says otherwise. Currents are peak phase amps.
export const specs: { label: string; value: string }[] = [
  { label: "Layout", value: "12 slot, 14 pole outrunner" },
  { label: "Size", value: "82 mm across, 23 mm stack" },
  { label: "Winding", value: "20 turns per tooth, 21 AWG, star" },
  { label: "Magnets", value: "14 × N42SH, 25.4 × 12.7 × 3.2 mm" },
  { label: "Core", value: "30 mild steel plates, 0.76 mm each" },
  { label: "Air gap", value: "1.2 mm, as designed" },
  { label: "Phase resistance", value: "0.256 Ω" },
  { label: "Phase inductance", value: "0.31 mH" },
  { label: "Torque constant", value: "0.145 N·m per amp" },
  { label: "Speed constant", value: "57 rpm per volt" },
  { label: "Peak torque", value: "1.57 N·m at 10.9 A" },
  { label: "Continuous torque", value: "about 1.15 N·m" },
  { label: "Top speed", value: "2,605 rpm on 48 V" },
  { label: "Rotor inertia", value: "6.2 × 10⁻⁴ kg·m²" },
  { label: "Cogging", value: "39 mN·m peak to peak" },
  { label: "Drag", value: "14 W at 1,000 rpm" },
]
