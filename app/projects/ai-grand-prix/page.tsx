"use client"

import { useEffect } from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { ArrowLeft, ArrowUpRight } from "lucide-react"
import { projects } from "@/lib/projects"
import { HOME, Label, NotebookHeader, mono, splitTitle } from "@/components/notebook"
import { AIGP_ASSETS, AIGP_SLUG, PLACEMENT, lessons, progression, seafoam, specs } from "@/lib/aigp"
import data from "@/lib/aigp-data.json"
import { trackEvent } from "@/lib/analytics"
import { cn } from "@/lib/utils"
import AutoVideo from "@/components/motor/auto-video"
import { BarChart, INK, LineChart } from "@/components/motor/charts"
import { DetectorViewer, DiedByGate, FailureBars, FlightScatter, HBars, Pipeline, WeightShift, WorldModelVersions } from "@/components/aigp/charts"

const CourseReplay = dynamic(() => import("@/components/aigp/course-replay"), { ssr: false })

function Section({ n, title, children, id }: { n: string; title: string; children: React.ReactNode; id?: string }) {
  return (
    <section id={id} className="scroll-mt-20 pt-20 md:pt-32">
      <div className="mb-8 flex items-baseline gap-4 border-b border-foreground pb-3 md:mb-10">
        <span className={cn(mono.className, "text-[13px] text-signal")}>{n}</span>
        <h2 className="text-2xl font-semibold tracking-[-0.03em] md:text-4xl">{title}</h2>
      </div>
      {children}
    </section>
  )
}

function Prose({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("max-w-[680px] space-y-5 text-base leading-relaxed text-foreground/80 sm:text-lg [&_strong]:font-medium [&_strong]:text-foreground", className)}>
      {children}
    </div>
  )
}

function Figure({ title, takeaway, children, caption }: { title: string; takeaway: string; children: React.ReactNode; caption?: string }) {
  return (
    <figure className="rounded-2xl bg-card p-4 md:p-6">
      <Label>{title}</Label>
      <p className="mb-4 mt-1.5 max-w-xl text-lg font-medium leading-snug tracking-[-0.01em] md:text-xl">{takeaway}</p>
      {children}
      {caption && <figcaption className="mt-4 text-sm leading-relaxed text-foreground/60">{caption}</figcaption>}
    </figure>
  )
}

function Stat({ value, unit, label }: { value: string; unit?: string; label: string }) {
  return (
    <div className="border-t border-foreground/20 pt-3">
      <div className="text-3xl font-semibold tracking-[-0.04em] md:text-5xl">
        {value}
        {unit && <span className="ml-1 text-base font-normal tracking-normal text-foreground/55 md:text-lg">{unit}</span>}
      </div>
      <Label className="mt-1.5 block">{label}</Label>
    </div>
  )
}

function Clip({ file, label, className, caption }: { file: string; label: string; className?: string; caption?: string }) {
  return (
    <figure>
      <AutoVideo file={file} label={label} className={className} base={AIGP_ASSETS} slug={AIGP_SLUG} sound={false} />
      {caption && <figcaption className="mt-3 text-sm leading-relaxed text-foreground/70">{caption}</figcaption>}
    </figure>
  )
}

function Still({ src, alt, caption }: { src: string; alt: string; caption: string }) {
  return (
    <figure>
      <div className="overflow-hidden rounded-2xl bg-black">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} loading="lazy" className="w-full" />
      </div>
      <figcaption className="mt-3 text-sm leading-relaxed text-foreground/70">{caption}</figcaption>
    </figure>
  )
}

const horizon = data.horizon as [number, number, number][]
const ppo = data.ppo as { label: string; finish: number; worlds: number; median: number }[]

export default function AigpPage() {
  const index = projects.findIndex((p) => p.slug === AIGP_SLUG)
  const next = projects[(index + 1) % projects.length]

  useEffect(() => {
    trackEvent.projectView(AIGP_SLUG)
  }, [])

  return (
    <div className="min-h-screen">
      <NotebookHeader />

      <div className="mx-auto max-w-[1200px] px-4 md:px-8">
        <div className="pt-8 md:pt-10">
          <Link href={`${HOME}#work`} className="group inline-flex items-center gap-2 transition-colors hover:text-signal">
            <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
            <Label className="transition-colors group-hover:text-signal">All projects</Label>
          </Link>
        </div>

        <header className="pb-10 pt-8 md:pb-16 md:pt-12">
          <div className="flex items-baseline gap-3">
            <span className={cn(mono.className, "text-[13px] text-signal")}>{String(index + 1).padStart(2, "0")}</span>
            <Label>Anduril and DCL&apos;s AI Grand Prix, summer 2026</Label>
          </div>
          <h1 className="mt-3 max-w-5xl text-4xl font-semibold leading-[0.98] tracking-[-0.045em] sm:text-5xl md:text-7xl">AI Grand Prix</h1>
          <p className="mt-6 max-w-2xl text-lg leading-snug text-foreground/70 md:text-xl">
            An autonomous drone race in a simulator. The drone had to fly a 17 gate course using only what its camera saw and what its IMU
            felt. We came in with no background in drone racing, very little compute and seven weeks, and finished {PLACEMENT} out of more than
            3,000 teams.
          </p>
          <div className="mt-10 grid grid-cols-2 gap-x-6 gap-y-8 md:mt-14 md:grid-cols-4">
            <Stat value={PLACEMENT} label="Out of 3,000+ teams" />
            <Stat value="35.37" unit="s" label="Official lap, 17 gates" />
            <Stat value="2,395" label="Logged flights in the last four days" />
            <Stat value="7" unit="weeks" label="From nothing to the record" />
          </div>
        </header>

        <figure className="pb-10 md:pb-16">
          <AutoVideo file="onboard-record" label="The record lap from the drone's own camera" className="aspect-video" base={AIGP_ASSETS} slug={AIGP_SLUG} sound={false} />
          <figcaption className="mt-3 text-sm leading-relaxed text-foreground/70">
            The 35.37 second record lap from the drone&apos;s camera, in real time. Green outlines are the gates the localizer had locked onto
            in that frame, and the green dots are the corners it used.
          </figcaption>
        </figure>
      </div>

      <main className="mx-auto max-w-[1200px] px-4 pb-10 md:px-8">
        <Section n="01" title="The lap">
          <Prose>
            <p>
              This is the course, built from our own map of the gates and the obstacle survey. The lines are four laps the drone actually
              flew, each one from the drone&apos;s own estimate of where it was. They race each other on the same clock, and the video next to
              it is the record lap&apos;s camera at that moment.
            </p>
          </Prose>
          <div className="mt-10">
            <CourseReplay />
          </div>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-foreground/70">
            Drag to orbit (two fingers on a phone), tap a lap to hide it. The Jul 31 and Aug 1 laps were archived before the harness logged
            the official timer, so their clocks come from the drone&apos;s own control steps.
          </p>
        </Section>

        <Section n="02" title="The competition">
          <Prose>
            <p>
              The AI Grand Prix was Anduril and DCL&apos;s autonomous drone racing competition. Everyone got the same simulator. Your code
              talks to it over MAVLink and gets a camera stream back, and the only thing that counts is the simulator&apos;s own gate
              counter.
            </p>
            <p>
              There were two virtual qualifiers. <strong>VQ1</strong> gave you the drone&apos;s absolute position, which made it mostly a
              control problem. <strong>VQ2</strong> took that away. Now the drone had to fly a 17 gate course through a hangar full of
              parked jets and pillars using only a camera and an IMU, with everything running live at 30 Hz.
            </p>
            <p>That changed basically the entire problem. If the drone doesn&apos;t know where it is, a good controller doesn&apos;t matter.</p>
          </Prose>
          <div className="mt-10">
            <Clip file="vq2-sim" label="The VQ2 course in the simulator, from the start line" className="aspect-video" caption="The VQ2 course in the simulator on July 29, recorded over remote desktop." />
          </div>
          <div className="mt-12">
            <Label>The live loop</Label>
            <div className="mt-4">
              <Pipeline />
            </div>
          </div>
        </Section>

        <Section n="03" title="Learning to fly at all">
          <div className="grid items-start gap-8 md:grid-cols-[6fr_5fr] md:gap-12">
            <Prose>
              <p>
                In June we were flying a six gate practice course, in a repo we called sea-foam. The first controller that &quot;worked&quot; flew
                straight off in the wrong direction the moment it ran live. It took five stacked coordinate frame bugs and a stale gate map
                to explain that one.
              </p>
              <p>
                We reverse engineered the simulator&apos;s physics from its binary and flew about two hours of system identification
                flights. The first reliable lap took 45.5 seconds. <strong>The biggest single jump was giving control away.</strong> We
                had been closing the rate loop ourselves at 49 Hz, and handing it to the simulator&apos;s own 120 Hz loop took 12.7
                seconds off in one change.
              </p>
              <p>
                Then lowering the attitude gain made it faster, because the steadier drone could hold higher speeds. End to end RL and
                MPPI both flew in our own simulator and tumbled the moment they flew in the real one.
              </p>
            </Prose>
            <Figure title="Six gate course, June" takeaway="45.5 s down to 23.1 s on the practice course.">
              <BarChart bars={seafoam.map((s) => ({ label: s.time.toFixed(1), value: s.time, note: s.label.split(" ").slice(0, 2).join(" ") }))} yLabel="Lap, s" highlight={["23.1"]} height={240} />
            </Figure>
          </div>
          <div className="mt-12">
            <Clip file="seafoam-june" label="The drone flying the six gate practice course in June" className="aspect-video" caption="Sea-foam flying the six gate practice course on June 19." />
          </div>
        </Section>

        <Section n="04" title="Flying it myself">
          <div className="grid items-start gap-8 md:grid-cols-[5fr_6fr] md:gap-12">
            <Prose>
              <p>
                I pulled out my old FPV controller, a RadioMaster TX12, and flew the course myself. On July 5 alone I logged 68 manual
                flights, about 97,650 camera frames.
              </p>
              <p>
                Some of that was training data, but honestly most of the value was learning what a fast line looks like. I could see where
                the drone needed to accelerate, where it needed to start turning early, which gates were actually hard, and which problems
                were perception and not control.
              </p>
              <p>
                A clean lap I flew became the reference the autonomous controller follows. Pure imitation wasn&apos;t enough though. The
                drone copied how careful I was, too.
              </p>
            </Prose>
            <Clip file="rc-flight" label="A manual RC flight through the VQ2 course from the drone's camera" className="aspect-video" caption="One of my RC flights on July 5, from the drone's camera." />
          </div>
        </Section>

        <Section n="05" title="Knowing where it is">
          <Prose>
            <p>
              Without GPS the drone works out where it is from the gates it can see. That needs a map of where every gate actually is, and
              ours kept drifting. Early versions looked locked for the first eight gates and then the later ones slid around as the drone got
              closer.
            </p>
            <p>
              So I clicked the four corners of the gate hole by hand in 216 camera frames, 256 corner fits in all, and solved each gate
              from those. Gates 10 and 14 got the most clicks because that&apos;s where the map was worst.
            </p>
            <p>
              <strong>Gate 9 was surveyed 0.47 meters off.</strong> We had a hand tuned +0.5 meter lateral bias in the controller at that
              gate, and it turned out it was just cancelling the map error. Fixing the map and taking the bias out was worth 0.2 seconds.
            </p>
          </Prose>
          <div className="mt-10">
            <Clip file="g9-fix" label="Gate 9 with the old and corrected map projected over the camera" className="aspect-video" caption="Gate 9 with the old map in red and the corrected map in green, over what the detector saw in yellow." />
          </div>
          <div className="mt-16 grid items-start gap-8 md:grid-cols-[5fr_6fr] md:gap-12">
            <Prose>
              <p>
                The filter is an error-state EKF. The IMU runs it forward at 120 Hz, and gate corners pull it back. At first it only looked
                at three gates, the last one, the current one and the next. Every gate looks the same, so matching a corner to the wrong
                gate could throw the estimate meters.
              </p>
              <p>
                Now it projects all 17 gates, matches corners one to one across all of them, and fuses every gate it can see in one update.
                That cut blind updates per lap from 40 to 19.
              </p>
              <p>
                The surprise was attitude. We had never let vision correct the drone&apos;s tilt, because one flat gate can&apos;t tell tilt
                from position. With two gates in view it can, and it turned out it has to. Without it the filter pushed all the error into
                position and diverged by 1.8 and 21 meters on two flights.
              </p>
            </Prose>
            <Still src={`${AIGP_ASSETS}/photos/hero-mid.jpg`} alt="Two gates locked at once with sixteen corners fused" caption="Two gates locked at once. 16 corners in one filter update, 2.2 cm position uncertainty." />
          </div>
        </Section>

        <Section n="06" title="Seeing the gates">
          <div className="grid items-start gap-8 md:grid-cols-[5fr_6fr] md:gap-12">
            <Prose>
              <p>
                GateNet takes the 640 by 360 camera frame and outputs a heatmap for each of the 8 gate corners. The corners go through PnP
                to get the gate&apos;s pose, and that goes into the filter.
              </p>
              <p>
                I went through about 30 versions of the vision stack. YOLO models, corner networks, crop trackers. YOLO found the gates
                fine but its pose was off by about 60 cm. The crop network got that to about 13 cm on the same frames.
              </p>
              <p>
                <strong>The biggest gain came from looking at where the models sucked.</strong> I spent around six hours clicking corners
                on the frames the detector was blind on: blurry frames, gates two meters away filling the whole image, gates half out of
                frame or behind a jet. Those seeded a set that grew to 39,443 labeled frames.
              </p>
            </Prose>
            <Figure title="Same frame, every version" takeaway="v7 kept finding two of four corners. v13 trained on its blind frames.">
              <DetectorViewer />
            </Figure>
          </div>
          <div className="mt-8 grid gap-6 md:grid-cols-2">
            <Figure title="Blind frames recovered" takeaway="Hand labeled failure frames took recovery from 44% to 61%.">
              <BarChart
                bars={[
                  { label: "v7", value: 44, note: "baseline" },
                  { label: "v12", value: 53, note: "snap labels" },
                  { label: "v13", value: 61, note: "hand seeded" },
                ]}
                yLabel="% recovered"
                highlight={["v13"]}
                height={220}
              />
            </Figure>
            <Figure title="Where the time went" takeaway="Moving GateNet from CPU to GPU took a frame from 220 ms to 28 ms.">
              <BarChart
                bars={[
                  { label: "CPU", value: 220, note: "about 3 Hz" },
                  { label: "GPU", value: 28, note: "10 Hz budget" },
                ]}
                yLabel="ms per frame"
                highlight={["GPU"]}
                height={220}
              />
            </Figure>
          </div>
          <Prose className="mt-10">
            <p>
              Version count wasn&apos;t progress though. v13 was better offline on blind frames and then failed six out of six full course
              flights live. The record lap ran v7 on most of the course and v13 only on gates 3 to 5.
            </p>
          </Prose>
        </Section>

        <Section n="07" title="A model of the simulator">
          <Prose>
            <p>
              A real simulator lap takes about 40 seconds. That&apos;s terrible if you want millions of RL steps, and we didn&apos;t have a
              lab full of GPUs. For most of the competition it was one shared RTX 5090 and my laptop&apos;s 5070 Ti, which also had to run
              the simulator.
            </p>
            <p>
              So we learned a model of the simulator from our own flight data. Instead of predicting everything from scratch, it integrates
              the physics we measured, a motor curve and drag, and five small neural networks only predict what the physics gets wrong. The
              whole thing is 1.6 MB and runs about 300,000 simulated steps a second on one GPU. A candidate search that would have been a week
              of flying took about ten minutes.
            </p>
          </Prose>
          <div className="mt-10 grid gap-6 md:grid-cols-2">
            <Figure title="Prediction error over time" takeaway="The learned correction cuts one second error from 0.87 m to 0.28 m.">
              <LineChart
                series={[
                  { name: "Physics alone", color: INK.sim, points: [[0, 0], ...horizon.map(([s, , p]) => [s, p] as [number, number])], dots: true },
                  { name: "With learned correction", color: INK.measured, points: [[0, 0], ...horizon.map(([s, l]) => [s, l] as [number, number])], dots: true },
                ]}
                xLabel="Seconds ahead"
                yLabel="Median position error, m"
                xDomain={[0, 1.1]}
                yDomain={[0, 1]}
                xFormat={(v) => v.toFixed(1)}
                yFormat={(v) => v.toFixed(2)}
                height={260}
                legend
              />
            </Figure>
            <Figure title="Every version" takeaway="31 versions in about 37 hours.">
              <WorldModelVersions />
            </Figure>
          </div>
          <Prose className="mt-10">
            <p>
              Every live crash went back in as training data, so the model that said &quot;this will work&quot; got corrected by the flight
              where it didn&apos;t. Each version is scored on its own test set, and the sets got harder once the model covered the whole
              course, which is why the error doesn&apos;t just go down. What stays the same is the gap to physics alone.
            </p>
            <p>
              <strong>It was never perfect.</strong> Over a second the error is about a third of a meter, and a gate opening is 1.5 meters.
              It was good for short horizons and for ranking candidates, not for replacing the real simulator.
            </p>
          </Prose>
        </Section>

        <Section n="08" title="When the optimizer cheats">
          <div className="grid items-start gap-8 md:grid-cols-[6fr_5fr] md:gap-12">
            <Prose>
              <p>
                Anything you optimize against a model finds where the model is wrong. One candidate finished about 99% of its laps in the
                learned simulator. Live, it finished one out of four.
              </p>
              <p>
                We pulled 18,046 command and gyro pairs from seven full recordings and measured the real rate loop. The old model thought
                the drone could yaw about 25% harder than it really can. The optimizer had found that and built its line around turns the
                drone couldn&apos;t make.
              </p>
              <p>
                It wasn&apos;t the only time. Our first gate counter said gates were passed that the simulator never registered. One early
                controller spent 30 seconds orbiting under gate 1 instead of going through it. And an offline search spent a while optimizing
                a controller that didn&apos;t exist, because it differed from the deployed one in three small ways: a wrong gate 5 and 6
                offset, a float32 rounding problem in a rotation, and a position offset of a few centimeters.
              </p>
            </Prose>
            <Figure title="Rate loop gain, model vs measured" takeaway="Yaw was the one that was way off.">
              <HBars
                rows={[
                  { label: "Roll, model", value: 2.78 },
                  { label: "Roll, measured", value: 2.51 },
                  { label: "Pitch, model", value: 2.73 },
                  { label: "Pitch, measured", value: 2.62 },
                  { label: "Yaw, model", value: 2.5 },
                  { label: "Yaw, measured", value: 2.0 },
                ]}
                highlight={["Yaw, model", "Yaw, measured"]}
              />
            </Figure>
          </div>
          <Prose className="mt-10">
            <p>
              After that nothing flew unless it beat the champion offline first, in fresh random worlds it hadn&apos;t been tuned on, with
              five model members that disagree. Then it had to win live too. We built a three layer check that proved the offline evaluator
              produced the same action as the live controller to about four millionths.
            </p>
          </Prose>
        </Section>

        <Section n="09" title="What the RL actually learned">
          <Prose>
            <p>
              There were a million ways to do control. Train everything with PPO. Learn a residual in our own simulator. Imitate my laps.
              Hand tune. We tried a lot of them. Pure end to end RL had the same transfer problems as in June.
            </p>
            <p>
              What worked was a hybrid. A reference controller that could already finish the course, following the optimized line, and
              PPO residual policies on top that make small corrections where learning actually helps. One actor handles the early and middle
              course, a second one specializes in the late gates. PPO never had to invent flying from scratch.
            </p>
          </Prose>
          <div className="mt-10 grid gap-6 md:grid-cols-[7fr_5fr]">
            <Figure
              title="How far each input's weights moved"
              takeaway="Trained on gates 0 to 4, it only changed how it treats gates 0 to 4."
              caption="First layer of one residual actor, 256 neurons by 53 inputs. Each bar is how much that input's weights moved between the start and the best checkpoint. The red bars are the inputs that say which gate is next, for gates 0 to 4."
            >
              <WeightShift />
            </Figure>
            <Figure title="Residual actor versions" takeaway="Gates 0 to 4 in the learned simulator, 1,024 to 2,048 worlds each.">
              <BarChart bars={ppo.map((p) => ({ label: p.label.replace("Reliability", "Rel."), value: Math.round(p.finish * 1000) / 10 }))} yLabel="% finished" highlight={["Primary v8"]} height={240} />
            </Figure>
          </div>
        </Section>

        <Section n="10" title="The grind">
          <Prose>
            <p>
              Making one good flight happen is very different from building something that repeatedly works. We would fix one gate, start
              reaching three gates farther, and immediately find a new way to crash. Sometimes a change looked amazing and then failed six
              times in a row.
            </p>
          </Prose>
          <div className="mt-10">
            <Figure title="Every logged flight, Jul 30 to Aug 3" takeaway="2,395 flights. 49 finished.">
              <FlightScatter />
            </Figure>
          </div>
          <div className="mt-6 grid gap-6 md:grid-cols-2">
            <Figure title="Where unfinished flights ended" takeaway="Gate 5 was a wall for a long time.">
              <DiedByGate />
            </Figure>
            <Figure title="Why they ended" takeaway="Mostly by hitting something.">
              <FailureBars />
            </Figure>
          </div>
          <Prose className="mt-10">
            <p>
              <strong>Sometimes it wasn&apos;t even the drone.</strong> The simulator got slower the longer it ran, from 63 ms frame hitches to
              272 ms overnight, and we spent hours thinking a policy had gotten worse. After that every flight logged its own timing health and
              aborted as an infrastructure fault instead of counting as a crash.
            </p>
            <p>
              We kept a frozen champion, flew the champion and the challenger alternately in the same session, replayed every failure, and
              tracked exactly where runs died. Compute management became part of the competition. At one point I had six laptops connected,
              each doing a different job: training a vision model, post-training YOLO, fitting dynamics, processing flight logs.
            </p>
          </Prose>
        </Section>

        <Section n="11" title="The last three days">
          <div className="grid items-start gap-8 md:grid-cols-[5fr_6fr] md:gap-12">
            <ol className="space-y-4">
              {progression.map((p) => (
                <li key={p.time} className="grid grid-cols-[4.5rem_1fr] gap-3 border-t border-foreground/15 pt-3">
                  <span className={cn(mono.className, "text-xl tabular-nums", p.time < 35.5 ? "text-signal" : "")}>{p.time.toFixed(2)}</span>
                  <span>
                    <span className={cn(mono.className, "block text-[10px] uppercase tracking-[0.08em] text-foreground/50")}>{p.date}</span>
                    <span className="text-foreground/80">{p.change}</span>
                  </span>
                </li>
              ))}
            </ol>
            <Figure title="Official VQ2 lap" takeaway="From first full lap to the record in three days.">
              <LineChart
                series={[{ name: "Official lap", color: INK.measured, points: progression.map((p, i) => [i, p.time] as [number, number]), dots: true }]}
                xLabel="Milestone"
                yLabel="Seconds"
                xDomain={[0, 4]}
                yDomain={[34, 41]}
                xFormat={(v) => progression[Math.round(v)]?.date ?? ""}
                height={260}
                legend
              />
            </Figure>
          </div>
          <Prose className="mt-10">
            <p>
              The record lap is one flight out of everything above. It ran the fast start from the 36.83 lap through gate 10, then an optimized
              line for gates 11 to 16 with a speed cap of 12 m/s, topping out around 12 m/s. The hardest corner, the reversal from gate 12 to
              14, was limited by the camera, not the motors. The drone can never see two gates at once there, so going faster just crashed
              faster.
            </p>
          </Prose>
        </Section>

        <Section n="12" title="Spec sheet">
          <dl className="grid grid-cols-2 gap-x-5 sm:gap-x-10 lg:grid-cols-4">
            {specs.map((sp) => (
              <div key={sp.label} className="border-t border-foreground/15 py-3">
                <dt>
                  <Label>{sp.label}</Label>
                </dt>
                <dd className={cn(mono.className, "mt-1 text-[13px] text-foreground/90")}>{sp.value}</dd>
              </div>
            ))}
          </dl>
        </Section>

        <Section n="13" title="What we learned">
          <div className="grid gap-x-10 gap-y-8 md:grid-cols-2 lg:grid-cols-3">
            {lessons.map((l, i) => (
              <div key={l.title} className="border-t border-foreground/20 pt-4">
                <span className={cn(mono.className, "text-[11px] text-signal")}>{String(i + 1).padStart(2, "0")}</span>
                <h3 className="mt-1 text-xl font-semibold tracking-[-0.02em]">{l.title}</h3>
                <p className="mt-2 leading-relaxed text-foreground/70">{l.body}</p>
              </div>
            ))}
          </div>
          <Prose className="mt-14">
            <p>
              We started with almost no domain knowledge and learned a ridiculous amount about RL, world models, system identification,
              visual localization and how hard it is to fly fast when the only thing telling you where you are is a blurry camera. It was
              extremely scrappy, which was probably my favorite part.
            </p>
          </Prose>
        </Section>

        {next && next.slug !== AIGP_SLUG && (
          <Link href={`/projects/${next.slug}`} className="group mt-24 block border-t border-foreground pt-6 md:mt-32">
            <Label>Next project · {String(((index + 1) % projects.length) + 1).padStart(2, "0")}</Label>
            <div className="mt-3 flex items-center justify-between gap-6">
              <span className="text-3xl font-semibold leading-[1.02] tracking-[-0.04em] transition-colors group-hover:text-signal sm:text-4xl md:text-6xl">
                {splitTitle(next.title).name}
              </span>
              <ArrowUpRight className="h-8 w-8 shrink-0 transition-transform group-hover:-translate-y-1 group-hover:translate-x-1 group-hover:text-signal md:h-12 md:w-12" />
            </div>
          </Link>
        )}

        <footer className="mt-20 flex flex-col justify-between gap-3 border-t border-foreground/15 pt-4 sm:flex-row">
          <Label>© {new Date().getFullYear()} Henry Speiser</Label>
          <Label>Built by hand, mostly</Label>
        </footer>
      </main>
    </div>
  )
}
