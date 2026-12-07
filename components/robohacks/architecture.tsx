import { cn } from "@/lib/utils"
import { Label, mono } from "@/components/notebook"

// How the pieces talk to each other, from the repo's README and lib/robot.
// Drawn in HTML so it reflows into one column on a phone.

function Box({ title, port, lines, accent }: { title: string; port?: string; lines: string[]; accent?: boolean }) {
  return (
    <div className={cn("rounded-xl border p-3 md:p-4", accent ? "border-signal/70 bg-signal/[0.06]" : "border-foreground/15 bg-background/60")}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[15px] font-semibold tracking-[-0.01em]">{title}</span>
        {port && <span className={cn(mono.className, "text-[10px] text-foreground/50")}>{port}</span>}
      </div>
      <ul className="mt-1.5 space-y-0.5 text-[13px] leading-snug text-foreground/65">
        {lines.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
    </div>
  )
}

function Wire({ label }: { label: string }) {
  return (
    <>
      <div className={cn(mono.className, "py-1.5 text-center text-[10px] uppercase tracking-[0.06em] text-signal md:hidden")}>↓ {label}</div>
      <div className="hidden pr-3 md:block">
        <div className={cn(mono.className, "mb-1 text-center text-[10px] uppercase tracking-[0.06em] text-signal")}>{label}</div>
        <div className="relative h-px bg-signal/70">
          <span className="absolute -right-px -top-[4px] h-0 w-0 border-y-[4.5px] border-l-[7px] border-y-transparent border-l-signal" />
        </div>
      </div>
    </>
  )
}

const services = [
  {
    wire: "WebSocket",
    title: "MARS robot",
    port: "rosbridge :9090",
    accent: true,
    lines: ["ROS 2 topics for driving, the head and lights", "Services for the arm and gripper", "Skill actions for arm moves to x y z", "Tag poses from both cameras come back"],
  },
  {
    wire: "HTTP",
    title: "Simulator",
    port: ":8000",
    lines: ["Same block tree, POST /simulate", "MARS URDF, ikpy for the arm, FCL collisions", "Streams a Rerun 3D view back to the page"],
  },
  {
    wire: "HTTP",
    title: "Vision server",
    port: ":8910",
    lines: ["OWLv2 finds objects from a text prompt", "Returns angle, distance and confidence"],
  },
  {
    wire: "HTTP",
    title: "Gemma",
    port: "Ollama :11434",
    lines: ["Runs locally in Docker", "Streams answers to the Gemma blocks"],
  },
]

export default function Architecture() {
  return (
    <figure className="rounded-2xl bg-card p-4 md:p-6">
      <Label>How it fits together</Label>
      <p className="mb-5 mt-1.5 max-w-xl text-lg font-medium leading-snug tracking-[-0.01em] md:text-xl">
        The program runs in the browser and sends the robot one command at a time.
      </p>
      <div className="grid items-center gap-3 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-6">
        <div className="space-y-2">
          <Box title="Browser" lines={["Blockly workspace", "Live Python preview of the blocks"]} />
          <div className={cn(mono.className, "text-center text-[10px] text-foreground/45")}>↓ block tree</div>
          <Box title="Block executor" lines={["Walks the tree in TypeScript", "Evaluates loops, ifs and variables", "Calls one robot method per block", "Logs every step to the console"]} />
        </div>
        <div className="space-y-3">
          {services.map((s) => (
            <div key={s.title} className="grid items-center md:grid-cols-[104px_minmax(0,1fr)]">
              <Wire label={s.wire} />
              <Box title={s.title} port={s.port} lines={s.lines} accent={s.accent} />
            </div>
          ))}
        </div>
      </div>
    </figure>
  )
}
