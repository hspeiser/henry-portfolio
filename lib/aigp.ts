// Content for the AI Grand Prix page. Kept apart from lib/projects.ts because this project gets its own layout.

export const AIGP_ASSETS = "/aigp"

export const AIGP_SLUG = "ai-grand-prix"

export const PLACEMENT = "25th"

// Official VQ2 lap times, each one the first finish after the change.
export const progression = [
  { date: "Jul 31", time: 40.01, change: "First full lap. The reference controller finishes all 17 gates." },
  { date: "Aug 1", time: 39.79, change: "Fixed the map. Gate 9 had been surveyed 0.47 m off." },
  { date: "Aug 2", time: 37.62, change: "Multi-gate localization and an optimized racing line." },
  { date: "Aug 2", time: 36.83, change: "Learned residual policies, routed by gate." },
  { date: "Aug 2", time: 35.37, change: "A faster line for gates 11 to 16, speed tuned." },
]

// The June six-gate course, from the sea-foam repo.
export const seafoam = [
  { label: "First reliable lap", time: 45.5 },
  { label: "Sim closes the rate loop", time: 32.8 },
  { label: "Speed tuning", time: 26.5 },
  { label: "Lower attitude gain", time: 23.1 },
]

// One hard frame per gate, scored by each detector. corners found / median corner error in pixels
export const detectorFrames = [
  { gate: 11, v7: "2/4 · 48.6 px", v13: "4/4 · 9.8 px", crop11: "4/4 · 6.5 px" },
  { gate: 12, v7: "2/4 · 1.3 px", v13: "4/4 · 1.4 px", crop11: "4/4 · 0.9 px" },
  { gate: 14, v7: "2/4 · 1.8 px", v13: "4/4 · 1.0 px", crop11: "4/4 · 1.5 px" },
  { gate: 15, v7: "1/4 · 4.7 px", v13: "4/4 · 5.7 px", crop11: "missed" },
  { gate: 16, v7: "2/4 · 1.7 px", v13: "4/4 · 1.7 px", crop11: "4/4 · 2.2 px" },
]

export const specs = [
  { label: "Record", value: "35.374649 s official, 17 gates" },
  { label: "Placement", value: `${PLACEMENT} of 3,000+ teams` },
  { label: "Sensors", value: "One camera and an IMU. No GPS, no odometry" },
  { label: "Control", value: "Body rates and thrust at 30 Hz" },
  { label: "Vision", value: "GateNet corner heatmaps on GPU at 10 Hz, 28 ms" },
  { label: "Localization", value: "Error-state EKF, every visible gate at once" },
  { label: "Policy", value: "Reference controller plus two PPO residual actors" },
  { label: "World model", value: "Measured physics plus 5 small MLPs, 1.6 MB" },
  { label: "Simulated speed", value: "About 300,000 steps a second on one GPU" },
  { label: "Labeled frames", value: "39,443, seeded by hand clicked corners" },
  { label: "Logged flights", value: "2,395 in the last four days, 49 finished" },
  { label: "Compute", value: "One shared RTX 5090 and a laptop RTX 5070 Ti" },
]

export const lessons = [
  {
    title: "Fix errors where they start",
    body: "We spent a while tuning a +0.5 m lateral bias into the controller at gate 9. It was the same size as the error in the map. Fixing the map was the real fix.",
  },
  {
    title: "Label what the model can't see",
    body: "Training the detector on frames it could almost see just rebuilt its blind spot. Hand clicking the frames where it failed is what moved it.",
  },
  {
    title: "A learned simulator will get gamed",
    body: "Anything that optimizes against a model finds where the model is wrong. We only trusted it for short horizons and made every candidate win live too.",
  },
  {
    title: "One fast lap proves nothing",
    body: "Changes that looked great failed six times in a row. We alternated champion and challenger in the same session and only promoted on a real comparison.",
  },
  {
    title: "Check the machine first",
    body: "The simulator got slower the longer it ran. For a while we thought our policy was getting worse when it was the computer.",
  },
  {
    title: "Use every GPU you can find",
    body: "With one shared 5090 and a laptop, compute was part of the competition. At one point six laptops were each doing a different job.",
  },
]
