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

function Down({ label, className }: { label: string; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center", className)}>
      <div className="h-3 w-px bg-signal/70" />
      <div className={cn(mono.className, "py-1 text-[10px] uppercase tracking-[0.06em] text-signal")}>{label}</div>
      <div className="relative h-3 w-px bg-signal/70">
        <span className="absolute -bottom-px left-1/2 h-0 w-0 -translate-x-1/2 border-x-[4.5px] border-t-[7px] border-x-transparent border-t-signal" />
      </div>
    </div>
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
      <div className="mx-auto grid max-w-3xl items-center md:grid-cols-[minmax(0,1fr)_88px_minmax(0,1fr)]">
        <Box title="Browser" lines={["Blockly workspace", "Live Python preview of the blocks"]} />
        <Down label="block tree" className="md:hidden" />
        <div className="hidden px-2 md:block">
          <div className={cn(mono.className, "mb-1 text-center text-[10px] uppercase tracking-[0.06em] text-signal")}>block tree</div>
          <div className="relative h-px bg-signal/70">
            <span className="absolute -right-px -top-[4px] h-0 w-0 border-y-[4.5px] border-l-[7px] border-y-transparent border-l-signal" />
          </div>
        </div>
        <Box title="Block executor" lines={["Walks the tree in TypeScript", "Evaluates loops, ifs and variables", "Calls one robot method per block", "Logs every step to the console"]} />
      </div>
      {/* One stem down from the executor, then a bus that splits to each service. */}
      <div className="hidden md:block">
        <div className="mx-auto max-w-3xl md:grid md:grid-cols-[minmax(0,1fr)_88px_minmax(0,1fr)]">
          <div />
          <div />
          <div className="flex justify-center">
            <div className="h-5 w-px bg-signal/70" />
          </div>
        </div>
      </div>
      <Down label="calls each one" className="md:hidden" />
      <div className="grid gap-2 md:grid-cols-4 md:gap-0">
        {services.map((s, i) => (
          <div key={s.title} className="flex flex-col md:px-1.5">
            <div className="relative hidden h-px md:block">
              <div
                className={cn(
                  "absolute top-0 h-px bg-signal/70",
                  i === 0 ? "left-1/2 -right-1.5" : i === services.length - 1 ? "-left-1.5 right-1/2" : "-left-1.5 -right-1.5"
                )}
              />
            </div>
            <Down label={s.wire} className="hidden md:flex" />
            <div className={cn(mono.className, "mb-1 text-[10px] uppercase tracking-[0.06em] text-signal md:hidden")}>{s.wire}</div>
            <div className="flex-1 [&>div]:h-full">
              <Box title={s.title} port={s.port} lines={s.lines} accent={s.accent} />
            </div>
          </div>
        ))}
      </div>
    </figure>
  )
}
