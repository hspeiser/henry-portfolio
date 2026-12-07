// Content for the Hour of Robotics page. Kept apart from lib/projects.ts because this project gets its own layout.

import type { MotorPhoto } from "@/lib/motor"

export const ROBOHACKS_ASSETS = "/robohacks"

export const ROBOHACKS_SLUG = "hour_of_robotics"

export const REPO_URL = "https://github.com/filipkujawa/hour_of_robotics"
export const DEMO_URL = "https://www.youtube.com/watch?v=Dn52xctBjB8"

// Note positions are fractions of the cropped image. x,y is the thing, lx,ly is where the label sits.
export const photos: Record<string, MotorPhoto> = {
  teamYc: {
    file: "team-yc",
    w: 1875,
    h: 2000,
    alt: "The four of us standing behind the Y Combinator sign",
    caption: "The team at the YC sign on Sunday evening, after the demos.",
  },
  tableSelfie: {
    file: "table-selfie",
    w: 2000,
    h: 1500,
    alt: "A selfie at our table with the team behind, one of them holding the robot's head",
    caption: "Our table on Sunday morning.",
  },
  earlyTest: {
    file: "early-test",
    w: 2000,
    h: 1500,
    alt: "The robot on the carpet with a small tag cube in front of it",
    caption: "The robot and a tag cube on the carpet, just before 6 am on Sunday.",
  },
  tagCube: {
    file: "tag-cube",
    w: 2000,
    h: 2000,
    alt: "A small white cube with a black ArUco tag on each face, held in a hand",
    caption: "One of the cubes. Each face has an ArUco tag, so the cameras can find it from any side.",
  },
  robotsLinedUp: {
    file: "robots-lined-up",
    w: 2000,
    h: 1333,
    alt: "A row of MARS robots lined up on a table",
    caption: "All of the robots lined up at the event.",
  },
  robotAndCube: {
    file: "robot-and-cube",
    w: 2000,
    h: 1121,
    alt: "The MARS robot on the carpet with its arm folded down and a tag cube in front of it",
    caption: "The Innate MARS robot and one of the tag cubes.",
    notes: [
      { x: 0.48, y: 0.18, lx: 0.04, ly: 0.1, label: "Two cameras in the head" },
      { x: 0.52, y: 0.26, lx: 0.96, ly: 0.12, label: "LiDAR" },
      { x: 0.35, y: 0.36, lx: 0.04, ly: 0.36, label: "6-DOF arm" },
      { x: 0.475, y: 0.47, lx: 0.04, ly: 0.58, label: "Gripper" },
      { x: 0.49, y: 0.42, lx: 0.96, ly: 0.28, label: "Camera in the gripper" },
      { x: 0.56, y: 0.52, lx: 0.96, ly: 0.44, label: "Drive base" },
      { x: 0.355, y: 0.72, lx: 0.04, ly: 0.86, label: "Tag cube" },
    ],
  },
  henryWatching: {
    file: "henry-watching",
    w: 1333,
    h: 2000,
    alt: "Me sitting in a chair watching the robot with a tag cube on the floor next to it",
    caption: "Me with the MARS robot.",
  },
  working: {
    file: "working",
    w: 2000,
    h: 1333,
    alt: "Three of us sitting around a laptop",
    caption: "Working on the project at the event.",
  },
  presenting: {
    file: "presenting",
    w: 2000,
    h: 1333,
    alt: "Three of us on stage with a microphone and a laptop, the app on the projector behind",
    caption: "Presenting Hour of Robotics at YC Robohacks.",
  },
  uiProgram: {
    file: "ui-program",
    w: 2000,
    h: 1120,
    alt: "The Hour of Robotics editor with a long block program, the simulator below and the console on the right",
    caption: "The editor with the full pick up program. Block categories on the left, the simulator underneath, the robot console on the right.",
  },
  uiSim: {
    file: "ui-sim",
    w: 2000,
    h: 1243,
    alt: "A simple block program above a 3D view of the robot in the simulator",
    caption: "A simple example running in the simulator.",
  },
  uiLive: {
    file: "ui-live",
    w: 2000,
    h: 1123,
    alt: "The editor with a live camera feed from the robot and the console log on the right",
    caption: "Running on the real robot. The camera feed and the console sit next to the blocks.",
  },
  uiArmcam: {
    file: "ui-armcam",
    w: 1946,
    h: 1494,
    alt: "The arm camera view in the app, looking down at a tag cube between the gripper fingers",
    caption: "The arm camera feed in the app, right before a pickup.",
  },
}

// One block in the pick up walkthrough. Text is split into plain words and filled-in slots so it renders like a block.
export type ProgramPart = string | { slot: string; tone?: "var" | "value" | "sensor" }

export type ArmPose = { x: number; z: number; open: boolean }

export type ProgramStep = {
  id: string
  color: string
  depth: number
  parts: ProgramPart[]
  // What the executor actually sends for this block, from lib/robot/executor.ts and connection.ts in the repo
  sends: string
  body: string
  // Diagram state after the block runs. Distances are made up for the drawing.
  view: { heading: number; travel: number; head: number; arm: ArmPose; seen?: "head" | "arm"; holding?: boolean }
}

const C = {
  head: "#a29bfe",
  arm: "#e17055",
  loop: "#5ba58c",
  vars: "#a55b80",
  move: "#00b894",
  logic: "#5b67a5",
  sensor: "#0984e3",
}

const TUCK: ArmPose = { x: 0.06, z: 0.3, open: false }

// A trimmed copy of the program in the demo video and the complex_example screenshot (values from the screenshot).
export const programSteps: ProgramStep[] = [
  {
    id: "tilt",
    color: C.head,
    depth: 0,
    parts: ["tilt head", { slot: "-20", tone: "value" }, "degrees"],
    sends: "publish /mars/head/set_position  -20",
    body: "Points the head down so the cameras can see the floor in front of the robot.",
    view: { heading: 0, travel: 0, head: -20, arm: TUCK },
  },
  {
    id: "joints",
    color: C.arm,
    depth: 0,
    parts: ["set all joints  J1", { slot: "-90", tone: "value" }, "J3", { slot: "-90", tone: "value" }, "others", { slot: "0", tone: "value" }],
    sends: "call /mars/arm/goto_js  six joint angles in radians",
    body: "Puts the arm in a known pose before it starts looking.",
    view: { heading: 0, travel: 0, head: -20, arm: TUCK },
  },
  {
    id: "loop",
    color: C.loop,
    depth: 0,
    parts: ["repeat while", { slot: "true", tone: "value" }],
    sends: "runs in the browser, nothing is sent",
    body: "Everything inside runs over and over, so it keeps going after each pickup.",
    view: { heading: 0, travel: 0, head: -20, arm: TUCK },
  },
  {
    id: "angle",
    color: C.vars,
    depth: 1,
    parts: ["set", { slot: "rotation", tone: "var" }, "to angle to tag", { slot: "head camera tag x", tone: "sensor" }, { slot: "head camera tag y", tone: "sensor" }],
    sends: "read /aruco_left/cube_pose once, then atan2(y, x) in degrees",
    body: "Reads where the cube is from the head camera and works out the angle to it.",
    view: { heading: 0, travel: 0, head: -20, arm: TUCK, seen: "head" },
  },
  {
    id: "turn",
    color: C.move,
    depth: 1,
    parts: ["turn left by", { slot: "rotation", tone: "var" }, "degrees"],
    sends: "publish /mars/rotate_delta  angle in radians",
    body: "Turns in place until the cube is straight ahead.",
    view: { heading: 1, travel: 0, head: -20, arm: TUCK, seen: "head" },
  },
  {
    id: "drive",
    color: C.logic,
    depth: 1,
    parts: ["if", { slot: "head camera tag x", tone: "sensor" }, "> 0.3  drive forward", { slot: "tag x − 0.15", tone: "sensor" }, "meters"],
    sends: "publish /mars/drive_heading  speed and time",
    body: "If the cube is more than 0.3 m out, drive until it is 0.15 m away. The real program also backs up if it is too close.",
    view: { heading: 1, travel: 1, head: -20, arm: TUCK, seen: "head" },
  },
  {
    id: "read-head",
    color: C.sensor,
    depth: 1,
    parts: ["read head tag x y z into", { slot: "tag_x", tone: "var" }, { slot: "tag_y", tone: "var" }, { slot: "tag_z", tone: "var" }],
    sends: "read /aruco_left/cube_pose  converted to the arm's frame",
    body: "Stores where the head camera sees the cube, measured from the base of the arm.",
    view: { heading: 1, travel: 1, head: -20, arm: TUCK, seen: "head" },
  },
  {
    id: "open",
    color: C.arm,
    depth: 1,
    parts: ["open gripper"],
    sends: "call /mars/arm/goto_js  same joints, gripper open",
    body: "Opens the gripper and leaves every other joint where it is.",
    view: { heading: 1, travel: 1, head: -20, arm: { ...TUCK, open: true } },
  },
  {
    id: "hover",
    color: C.arm,
    depth: 1,
    parts: ["move arm to x", { slot: "tag_x − 0.055", tone: "var" }, "y", { slot: "tag_y", tone: "var" }, "z", { slot: "tag_z + 0.06", tone: "var" }],
    sends: "action /execute_skill  innate-os/arm_move_to_xyz",
    body: "Sends the gripper to just short of the cube and 6 cm above it. The robot solves the joint angles itself.",
    view: { heading: 1, travel: 1, head: -20, arm: { x: 0.105, z: 0.115, open: true } },
  },
  {
    id: "read-arm",
    color: C.sensor,
    depth: 1,
    parts: ["read arm tag x y into", { slot: "tag_x", tone: "var" }, { slot: "tag_y", tone: "var" }],
    sends: "read /aruco/cube_pose  from the camera in the gripper",
    body: "Now the arm camera is right over the cube, so it reads the position again from much closer.",
    view: { heading: 1, travel: 1, head: -20, arm: { x: 0.105, z: 0.115, open: true }, seen: "arm" },
  },
  {
    id: "down",
    color: C.arm,
    depth: 1,
    parts: ["move arm to x", { slot: "tag_x + 0.055", tone: "var" }, "y", { slot: "tag_y", tone: "var" }, "z", { slot: "tag_z + 0.04", tone: "var" }],
    sends: "action /execute_skill  innate-os/arm_move_to_xyz",
    body: "Moves down onto the cube using the closer reading.",
    view: { heading: 1, travel: 1, head: -20, arm: { x: 0.15, z: 0.07, open: true }, seen: "arm" },
  },
  {
    id: "close",
    color: C.arm,
    depth: 1,
    parts: ["close gripper"],
    sends: "call /mars/arm/goto_js  same joints, gripper closed",
    body: "Closes on the cube.",
    view: { heading: 1, travel: 1, head: -20, arm: { x: 0.15, z: 0.07, open: false }, holding: true },
  },
  {
    id: "lift",
    color: C.arm,
    depth: 1,
    parts: ["move arm to x", { slot: "tag_x", tone: "var" }, "y", { slot: "tag_y", tone: "var" }, "z", { slot: "tag_z + 0.1", tone: "var" }],
    sends: "action /execute_skill  innate-os/arm_move_to_xyz",
    body: "Lifts it 10 cm off the ground.",
    view: { heading: 1, travel: 1, head: -20, arm: { x: 0.15, z: 0.14, open: false }, holding: true },
  },
]

// Commit times from the repo's git log, in hours from midnight Saturday April 11, Pacific time.
export const commitHours = [
  -4.39, -4.38, -4.23, 11.9, 12.02, 12.29, 12.88, 13.0, 13.03, 13.33, 13.87, 13.95, 14.01, 14.09, 14.19, 14.37, 14.38, 14.59,
  14.92, 15.21, 15.36, 15.38, 15.4, 15.52, 15.55, 15.59, 15.73, 15.73, 15.75, 15.82, 16.08, 16.11, 16.86, 16.92, 17.27, 17.34,
  17.4, 17.99, 18.09, 18.09, 18.69, 18.81, 18.97, 19.88, 19.97, 20.15, 21.78, 22.4, 22.91, 23.02, 23.33, 23.5, 24.65, 25.01,
  28.53, 28.66, 28.97, 29.53, 29.89, 30.99, 31.2, 31.2, 31.29, 31.43, 31.54, 31.61, 33.22, 33.3, 35.19, 35.23, 35.24, 35.24,
  35.3, 35.5, 35.57, 35.77, 35.84, 35.86, 36.15, 36.71, 37.21, 37.86, 38.37, 38.38, 38.72,
]

// Commit messages exactly as they were written.
export const commitNotes = [
  { at: 15.36, when: "Sat 3:21 pm", msg: "Add arm working fully" },
  { at: 18.81, when: "Sat 6:48 pm", msg: "add actual functions for tag detection" },
  { at: 28.53, when: "Sun 4:31 am", msg: "cube cube cube" },
  { at: 30.99, when: "Sun 6:59 am", msg: "add gemma" },
  { at: 35.84, when: "Sun 11:50 am", msg: "add voice input stuff" },
  { at: 37.86, when: "Sun 1:51 pm", msg: "big massive demo" },
]

export const specs = [
  { label: "Result", value: "2nd place, RoboHacks at YC" },
  { label: "Robot", value: "Innate MARS, ROS 2" },
  { label: "Hardware", value: "LiDAR, two head cameras, arm camera, drive base, 6-DOF arm" },
  { label: "Blocks", value: "72 robot blocks in 16 categories" },
  { label: "Editor", value: "Blockly 12, Next.js, React" },
  { label: "Robot link", value: "roslib over a rosbridge WebSocket" },
  { label: "Motion", value: "ROS 2 topics, services and skill actions" },
  { label: "Simulator", value: "FastAPI, ikpy, python-fcl, Rerun" },
  { label: "Tag tracking", value: "ArUco cubes, head and arm cameras" },
  { label: "Vision", value: "OWLv2, open vocabulary" },
  { label: "Language model", value: "Gemma through Ollama, on device" },
  { label: "Lessons", value: "7 chapter course outline plus 3 showcase challenges" },
]
