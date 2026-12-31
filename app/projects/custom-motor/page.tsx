"use client"

import { useEffect } from "react"
import MotorAssembly from "@/components/motor/motor-assembly"
import Link from "next/link"
import { ArrowLeft, ArrowUpRight } from "lucide-react"
import { projects } from "@/lib/projects"
import { HOME, Label, NotebookHeader, mono, splitTitle } from "@/components/notebook"
import { MOTOR_ASSETS, MOTOR_SLUG, comparison, explodeStages, lessons, parts, photos, specs, type MotorPhoto } from "@/lib/motor"
import data from "@/lib/motor-data.json"
import { trackEvent } from "@/lib/analytics"
import { cn } from "@/lib/utils"
import AnnotatedPhoto from "@/components/motor/annotated-photo"
import HowItWorks from "@/components/motor/cross-section"
import SlotExplorer, { CornerFillet } from "@/components/motor/slot-explorer"
import TelemetryVideo from "@/components/motor/telemetry-video"
import BurstVideo from "@/components/motor/burst-video"
import AutoVideo from "@/components/motor/auto-video"
import { PlateLeak, StackHeight } from "@/components/motor/plate-diagrams"
import RobotActuators from "@/components/motor/robot-actuators"
import MotorSong from "@/components/motor/motor-song"
import { INK, LineChart } from "@/components/motor/charts"


const LAMBDA_SIM = 0.015557 // Wb, FEMM
const LAMBDA_REAL = 0.01383 // Wb, bench
const emfLine = (lambda: number): [number, number][] => [0, 1900].map((rpm) => [rpm, ((2 * Math.PI * 7 * rpm) / 60) * lambda])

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

// Photos side by side, each as wide as its shape needs so they all come out the same height.
function PhotoRow({ items, className }: { items: MotorPhoto[]; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-6 md:flex-row md:gap-8", className)}>
      {items.map((p) => (
        <div key={p.file} className="min-w-0 md:basis-0" style={{ flexGrow: p.w / p.h }}>
          <AnnotatedPhoto photo={p} />
        </div>
      ))}
    </div>
  )
}

function Figure({ title, takeaway, children }: { title: string; takeaway: string; children: React.ReactNode }) {
  return (
    <figure className="rounded-2xl bg-card p-4 md:p-6">
      <Label>{title}</Label>
      <p className="mb-4 mt-1.5 max-w-xl text-lg font-medium leading-snug tracking-[-0.01em] md:text-xl">{takeaway}</p>
      {children}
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

export default function MotorPage() {
  const index = projects.findIndex((p) => p.slug === MOTOR_SLUG)
  const next = projects[(index + 1) % projects.length]

  useEffect(() => {
    trackEvent.projectView(MOTOR_SLUG)
  }, [])

  const steadyFwd = data.steady.filter((r) => r.dir === "fwd")
  const steadyRev = data.steady.filter((r) => r.dir === "rev")
  const emfPoints = [...steadyFwd, ...steadyRev].map((r) => [r.rpm, r.emf] as [number, number])
  const dragPoints = steadyFwd.map((r) => [r.rpm, r.dragW] as [number, number])
  const linearity = data.linearity.map((r) => [r.i, r.acc] as [number, number]).sort((p, q) => p[0] - q[0])

  return (
    <div className="min-h-screen">
      <NotebookHeader />

      {/* Intro */}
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
            <Label>Designed, simulated, machined, glued and wound by hand</Label>
          </div>
          <h1 className="mt-3 max-w-5xl text-4xl font-semibold leading-[0.98] tracking-[-0.045em] sm:text-5xl md:text-7xl">
            Custom Outrunner Actuator
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-snug text-foreground/70 md:text-xl">
            Actuators are around 70 percent of the cost of a robot. I read a lot about why, but I wanted to feel why they are so hard to
            make. So I built one from scratch.
          </p>
          <div className="mt-10 grid grid-cols-2 gap-x-6 gap-y-8 md:mt-14 md:grid-cols-4">
            <Stat value="240" label="Turns of wire, by hand" />
            <Stat value="2.6" unit="N·m" label="Peak torque on the bench" />
            <Stat value="719" unit="W" label="Peak power in, on 52 V" />
            <Stat value="2,780" unit="rpm" label="Top speed on 52 V" />
          </div>
        </header>

        <figure className="pb-10 md:pb-16">
          <div className="overflow-hidden rounded-2xl bg-muted" style={{ aspectRatio: "16 / 9" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`${MOTOR_ASSETS}/cover.jpg`}
              srcSet={`${MOTOR_ASSETS}/cover-sm.jpg 1200w, ${MOTOR_ASSETS}/cover.jpg 2400w`}
              sizes="(max-width: 1200px) 100vw, 1200px"
              alt="The finished outrunner motor clamped to a workbench"
              className="h-full w-full object-cover"
              fetchPriority="high"
            />
          </div>
          <figcaption className="mt-3 text-sm leading-relaxed text-foreground/70">
            The finished motor on the test bench.
          </figcaption>
        </figure>
      </div>

      <main>
      {/* Exploded view */}
      <div id="assembly" className="scroll-mt-14">
        <div className="mx-auto max-w-[1400px]">
          <MotorAssembly stages={explodeStages} modelUrl={`${MOTOR_ASSETS}/assembly-v2.glb?finish=3`} />
        </div>
      </div>

      <div className="mx-auto max-w-[1200px] px-4 pb-10 md:px-8">
        <Section n="01" title="Why build one">
          <div className="grid items-center gap-10 md:grid-cols-2 md:gap-12">
          <Prose>
            <p>
              When I was reading about what the most important and most scarce things in robotics are, it was the actuators. They account
              for around 70 percent of the cost of each robot. I wanted to know why they are so hard to make, why they can&apos;t be
              customized easily, and why you need so much equipment to design, assemble and manufacture them.
</p>
            <p>
              I did a bunch of research and I kind of understood why. But I didn&apos;t fully understand, because I hadn&apos;t felt it. So
              I designed an outrunner motor, simulated it, had the round parts machined, and did the rest by hand.
</p>
            <p>
              I now feel why. I felt it gluing the plates together, and wrapping the stator by hand, and recoating the varnish, and turning
              the hub down on the lathe over and over until it fit. <strong>But the first time it spun was amazing.</strong> It isn&apos;t
              done. I&apos;m still testing it, and I want to build a robot arm from scratch with this actuator.
</p>
          </Prose>
            <RobotActuators />
          </div>
        </Section>

        <Section n="02" title="How it works">
          <div className="mb-12 grid items-center gap-8 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] md:gap-12">
            <Prose>
              <p>
                Fourteen magnets are on the rotor outside and twelve coils are on the stator inside. The controller drives current through
                three phases in sequence, and the coils pull the magnets around.
              </p>
              <p>
                Take the cover off, look straight in from the front, and you get the first view below. The second one is the magnetic
                field in the same motor at the same moment, sliced through the middle.
              </p>
            </Prose>
            <figure className="mx-auto w-full max-w-[340px] md:max-w-none">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`${MOTOR_ASSETS}/cover-off.webp`}
                alt="CAD model of the motor with its front cover and shaft pulled out, showing the coils and magnets inside"
                width={960}
                height={830}
                loading="lazy"
                className="h-auto w-full"
              />
              <figcaption className="mt-3 text-sm leading-relaxed text-foreground/70">The motor with its cover and shaft pulled out.</figcaption>
            </figure>
          </div>
          <HowItWorks />
        </Section>

        <Section n="03" title="Designing it in simulation">
          <Prose>
            <p>
              My original design fit 23 turns of wire on each tooth, but only packed the way a machine packs them. At the spacing I can wind by
              hand, <strong>it would have held 16.</strong>
            </p>
            <p>
              Thinner steel leaves more room for wire, but it also carries less of the magnetic field. To find the best balance I simulated 64
              tooth shapes in FEMM, a free 2D magnetics solver. It was slow on the CPU, so I moved the solver onto a GPU, which ran a batch
              about 27 times faster.
            </p>
          </Prose>
          <div className="mt-10 md:mt-14">
            <SlotExplorer />
            <p className="mt-5 max-w-3xl text-sm leading-relaxed text-foreground/70">
              The drawing is one slot with a tooth on each side, so it holds one side of two coils. Each circle is a turn of wire. Every dot
              is a shape I simulated, and you can move over them to see each one.
            </p>
          </div>
          <Prose className="mt-12 md:mt-16">
            <p>
              The one I picked has thinner teeth and a thinner back, and makes about 12 percent more torque for the same heat. I 3D printed it
              and wound it before cutting any steel, and I got <strong>20 turns</strong> on.
            </p>
          </Prose>
          <Prose className="mt-16 md:mt-20">
            <p>
              <strong>I also rounded one corner.</strong> Cogging is the bumpy feeling when you turn the motor by hand. Adding a 0.5 mm fillet
              under each tooth tip cut it to about a third in simulation, and it doesn&apos;t take any room from the wire.
            </p>
          </Prose>
          <div className="mt-8">
            <CornerFillet />
          </div>
        </Section>

        <Section n="04" title="Making the parts">
          <Prose>
            <p>
              The hub, shaft and rotor can were CNC machined, with the tightest tolerance at ±0.05 mm. The face plate and stator plates were
              cut from sheet. I did the rest by hand.
</p>
          </Prose>
          <dl className="mt-10 grid grid-cols-2 gap-x-5 sm:gap-x-10 lg:grid-cols-5">
            {parts.map((part) => (
              <div key={part.name} className="border-t border-foreground/15 py-3">
                <dt>
                  <Label>{part.name}</Label>
                </dt>
                <dd className={cn(mono.className, "mt-1 text-[13px] text-foreground/90")}>{part.material}</dd>
                <dd className="mt-1 text-sm text-foreground/60">{part.detail}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-10 grid gap-6 md:grid-cols-[7fr_5fr] md:gap-8">
            <AnnotatedPhoto photo={photos.partsFlatlay} />
            <div className="space-y-6 md:space-y-8">
              <AnnotatedPhoto photo={photos.stackLoose} />
              <Prose>
                <p>
                  <strong>The stator plates have to be glued into one stack.</strong> I glued them one at a time on a 3D printed jig. I had to
                  come up with a few different ways to do this before it worked.
</p>
                <p>
                  This is where I learned how important it is to surface prep metal before epoxying it. Epoxy doesn&apos;t do anything if
                  the surface isn&apos;t prepped.
</p>
              </Prose>
            </div>
          </div>
          <PhotoRow items={[photos.firstPlate, photos.stackClamped]} className="mt-6 md:mt-8" />

          <Prose className="mt-16 md:mt-24">
            <p>
              <strong>The magnets needed their own jig.</strong> They pull toward each other, so they won&apos;t stay in their pockets on
              their own. A 3D printed plug holds them against the steel while the epoxy cures.
</p>
            <p>North and south alternate all the way around.</p>
          </Prose>
          <PhotoRow items={[photos.magnetJig, photos.rotorMagnets]} className="mt-10" />
        </Section>

        <Section n="05" title="Insulating the stator">
          <Prose>
            <p>
              Magnet wire is copper with a thin enamel coating. The edges of the laser cut plates are sharp. If the wire drags across a
              sharp edge, the enamel comes off and the wire shorts to the stator.
</p>
            <p>So the stator has to be insulated before winding. It took me a few tries to get that right.</p>
          </Prose>
          <PhotoRow items={[photos.deburr, photos.oven]} className="mt-10" />
          <PhotoRow items={[photos.coatingTests, photos.statorInOven]} className="mt-6 md:mt-8" />
          <Prose className="mt-12">
            <p>
              The first coat of varnish wasn&apos;t thick enough, so I had to recoat it multiple times. I also learned that varnish
              doesn&apos;t stick to sharp corners, so I had to Dremel them down. For the slots I tried PTFE tape first, and it was not good
              at protecting the wire from the corners.
</p>
          </Prose>
          <PhotoRow items={[photos.coatedStator, photos.blackTape]} className="mt-10" />
        </Section>

        <Section n="06" title="Winding">
          <div className="grid gap-6 md:grid-cols-[7fr_5fr] md:gap-10">
            <AnnotatedPhoto photo={photos.winding} />
            <Prose>
              <p>
                Twelve teeth with twenty turns each. Wrapping the stator took me around nine hours, because I kept ripping the enamel off
                and shorting the wire to the stator. Every time that happens the tooth has to be unwound and redone.
</p>
              <p>
                It is also really hard to keep track of how many turns you have done. When you are trying to do 20, you have internal
                battles with yourself about whether you are on 15 or 16. You end up undoing it and doing it again. Then you make a mistake
                and have to undo it again.
</p>
              <p>
                Direction matters too. Some coils are wound clockwise and some counterclockwise, following the winding diagram on the
                laptop.
</p>
            </Prose>
          </div>
          <PhotoRow items={[photos.continuity, photos.wound]} className="mt-6 md:mt-8" />
          <div className="mt-16 grid items-center gap-6 md:mt-24 md:grid-cols-[4fr_8fr] md:gap-10">
            <AutoVideo file="first-assembly" label="Sliding the rotor over the stator for the first time" className="aspect-[9/16]" />
            <Prose>
              <p>
                <strong>Then the rotor went on for the first time.</strong> The magnets pull the rotor toward the stator, so as it slides
                on it gets pulled down and smacks into place with a really satisfying click.
              </p>
              <p>
                <strong>PS. Turn on the audio for this one.</strong>
              </p>
            </Prose>
          </div>
        </Section>

        <Section n="07" title="First spin">
          <Prose className="mb-10">
            <p>
              The euphoria when it first spun was amazing. I clamped it to the bench, connected an ODrive controller and an encoder, ran
                the calibration, and it worked.
</p>
          </Prose>
          <TelemetryVideo />
          <div className="mt-6 md:mt-8">
            <BurstVideo />
          </div>
          <div className="mt-6 md:mt-8">
            <AnnotatedPhoto photo={photos.bench} className="mx-auto max-w-4xl" />
          </div>
        </Section>

        <Section n="08" title="Simulation vs. measured">
          <Prose>
            <p>
              I had a simulation of this exact motor, so I wanted to see how close it was. I ran 17 tests in one
              afternoon in November and more in December.
</p>
            <p>
              <strong>Most of it matched.</strong> The main difference is that the motor makes about 11 percent less magnetic flux than
              the simulation predicted. Most of the other differences come from that.
</p>
          </Prose>

          <div className="mt-10 grid gap-6 md:grid-cols-2 md:gap-8">
            <Figure title="Voltage the magnets generate" takeaway="Back-EMF is linear with speed, about 11 percent below the simulation.">
              <LineChart
                xLabel="rpm"
                yLabel="volts"
                xDomain={[0, 1900]}
                yDomain={[0, 24]}
                series={[
                  { name: "Simulated", color: INK.sim, points: emfLine(LAMBDA_SIM), dashed: true },
                  { name: "Measured", color: INK.measured, points: emfLine(LAMBDA_REAL), width: 1.5 },
                  { name: "Measured points", color: INK.measured, points: emfPoints, dots: true, line: false, labelAt: "none" },
                ]}
              />
            </Figure>
            <Figure title="Torque linearity" takeaway="Acceleration stays close to a straight line with current all the way to 19 amps.">
              <LineChart
                xLabel="amps"
                yLabel="rev/s²"
                xDomain={[0, 20]}
                yDomain={[0, 750]}
                series={[
                  { name: "Straight line", color: INK.sim, points: [[0.95, 0], [20, 720]], dashed: true, labelAt: "none" },
                  { name: "November", color: INK.measured, points: linearity, dots: true, line: false },
                  { name: "December", color: INK.third, points: data.linearityHigh as [number, number][], dots: true, line: false },
                ]}
              />
            </Figure>
          </div>

          <div className="mt-12 grid items-center gap-8 md:mt-16 md:grid-cols-2 md:gap-12">
            <Prose>
              <p>
                <strong>I also measured the torque directly.</strong> I put a 200 mm arm on the shaft, let it push on a kitchen scale and
                stepped the current up and down.
              </p>
              <p>It makes 0.141 N·m per amp, within about 3 percent of what the back-EMF said.</p>
            </Prose>
            <AnnotatedPhoto photo={photos.torqueArm} />
          </div>
          <div className="my-10 grid items-start gap-6 md:grid-cols-2 md:gap-8">
            <Figure title="Pushing on a scale" takeaway="Every extra amp adds about 72 grams at the end of the arm.">
              <LineChart
                xLabel="amps"
                yLabel="grams"
                xDomain={[0, 4.5]}
                yDomain={[0, 400]}
                legend
                series={[
                  { name: "Simulated torque per amp", color: INK.sim, points: [[0, 24], [4.4, 394]], dashed: true },
                  { name: "Measured", color: INK.measured, points: data.arm as [number, number][], dots: true, line: false },
                ]}
              />
              <p className="mt-3 text-sm leading-relaxed text-foreground/60">
                Both start at 24 grams, which is where the measured line meets zero amps. I wiggled the current at each step so friction
                didn&apos;t hold the arm.
              </p>
            </Figure>
            <AnnotatedPhoto photo={photos.torqueScale} />
          </div>

          <div className="mt-6 overflow-hidden rounded-2xl bg-card md:mt-8">
            <div className="grid grid-cols-[1.3fr_1fr_1fr_0.7fr] gap-x-3 border-b border-foreground/15 px-4 py-3 md:grid-cols-[1.2fr_0.8fr_0.8fr_0.5fr_2fr] md:px-6">
              <Label>Quantity</Label>
              <Label>Simulated</Label>
              <Label>Measured</Label>
              <Label>Diff</Label>
              <Label className="hidden md:block">Why</Label>
            </div>
            {comparison.map((row) => (
              <div
                key={row.what}
                className="grid grid-cols-[1.3fr_1fr_1fr_0.7fr] items-baseline gap-x-3 border-b border-foreground/10 px-4 py-3 text-sm last:border-0 md:grid-cols-[1.2fr_0.8fr_0.8fr_0.5fr_2fr] md:px-6"
              >
                <span className="font-medium">{row.what}</span>
                <span className={cn(mono.className, "text-[12px] text-foreground/60 md:text-[13px]")}>{row.sim}</span>
                <span className={cn(mono.className, "text-[12px] md:text-[13px]")}>{row.real}</span>
                <span className={cn(mono.className, "text-[12px] text-signal md:text-[13px]")}>{row.delta}</span>
                <span className="col-span-4 mt-1 text-foreground/60 md:col-span-1 md:mt-0">{row.note}</span>
              </div>
            ))}
          </div>

          <div className="mt-12 grid items-center gap-8 md:mt-16 md:grid-cols-2 md:gap-12">
            <Prose>
              <p>
                <strong>Why is the flux low?</strong> Mostly the stack height. I simulated 25.4 mm of steel, the same as the magnets, and
                ended up gluing 22.9 mm.
              </p>
              <p>The rest is probably a slightly bigger air gap and magnets a little under their datasheet strength.</p>
            </Prose>
            <StackHeight />
          </div>
          <Prose className="mt-12 md:mt-16">
            <p>
              <strong>Why does it cog more?</strong> The teeth and magnets aren&apos;t all identical, which makes sense for something glued
              together by hand.
            </p>
          </Prose>

          <div className="mt-10 grid gap-6 md:grid-cols-2 md:gap-8">
            <Figure title="Cogging over one turn" takeaway="Measured cogging is about four times the simulated range.">
              <LineChart
                xLabel="rotor angle, degrees"
                yLabel="mN·m"
                xDomain={[0, 360]}
                yDomain={[-30, 30]}
                bands={[{ y0: -4.35, y1: 4.35, color: INK.sim, label: "simulated range" }]}
                series={[{ name: "Measured", color: INK.measured, points: data.cogging.map((v, i) => [i * 0.5, v] as [number, number]), width: 1.25 }]}
              />
            </Figure>
            <Figure title="No-load loss" takeaway="It takes 14 watts to spin at 1,000 rpm with no load.">
              <LineChart
                xLabel="rpm"
                yLabel="watts"
                xDomain={[0, 1900]}
                yDomain={[0, 40]}
                series={[{ name: "Measured", color: INK.measured, points: dragPoints, dots: true }]}
                marks={[{ x: 1000, label: "14 W" }]}
              />
            </Figure>
          </div>

          <div className="mt-12 grid items-center gap-8 md:mt-16 md:grid-cols-2 md:gap-12">
            <Prose>
              <p>
                <strong>The plates aren&apos;t insulated from each other.</strong> I thought the epoxy would keep them apart, but my
                multimeter beeps from the top plate to the bottom plate.
              </p>
              <p>So current can loop through the whole stack, and some of that 14 watts is probably from this.</p>
              <p>
                The rest is mostly the steel. I used mild steel more than twice as thick as proper motor steel because it was easy to get
                laser cut.
              </p>
            </Prose>
            <PlateLeak />
          </div>
          <Prose className="mt-12 md:mt-16">
            <p>
              <strong>I also ran heating tests</strong> with the rotor stalled. There is no temperature sensor in the motor, so the
              temperature comes from how much the copper&apos;s resistance changes.
            </p>
          </Prose>
          <div className="mt-8">
            <Figure title="Winding temperature, stalled" takeaway="It can hold about 8 amps continuously. 11 amps is only good for a few seconds.">
              <LineChart
                height={320}
                xLabel="seconds"
                yLabel="°C"
                xDomain={[0, 620]}
                yDomain={[20, 95]}
                series={[
                  { name: "8 A", color: INK.measured, points: [...data.T12.heat, ...data.T12.cool] as [number, number][] },
                  { name: "11.3 A", color: INK.third, points: [...data.T13.heat, ...data.T13.cool] as [number, number][] },
                ]}
              />
            </Figure>
          </div>
          <Prose className="mt-12">
            <p>
              <strong>One thing went wrong.</strong> The encoder was on a cardboard mount and it moved, so the controller was driving the
              coils at the wrong time until the motor couldn&apos;t hold its speed. I fixed it and reran the test.
            </p>
            <p>
              <strong>One thing I can&apos;t explain yet.</strong> In the arm test the shaft twisted about 4 degrees at 5 amps and sprang
              back. It could be the motor mount or the 3D printed hub on the arm.
            </p>
          </Prose>
        </Section>

        <Section n="09" title="Full power">
          <Prose>
            <p>
              I wanted to know how much power it can take. There is nothing on the shaft, so I load it by throwing its own rotor up to
              speed as hard as possible.
            </p>
            <p>
              On 48 volts it peaked at 644 watts. On 52 volts it peaked at <strong>719 watts</strong> and went from 600 to over 2,200 rpm
              in about 50 milliseconds.
            </p>
          </Prose>
          <div className="mt-10 grid gap-6 md:grid-cols-2 md:gap-8">
            <Figure title="Power from the supply" takeaway="More voltage lets it keep pulling power at higher speed.">
              <LineChart
                xLabel="milliseconds"
                yLabel="watts"
                xDomain={[0, 130]}
                yDomain={[0, 800]}
                legend
                series={[
                  { name: "48 V", color: INK.third, points: data.power48.map((r) => [r[0], r[2]] as [number, number]) },
                  { name: "52 V", color: INK.measured, points: data.power52.map((r) => [r[0], r[2]] as [number, number]) },
                ]}
              />
            </Figure>
            <Figure title="Speed in the same bursts" takeaway="Both launches are the same until the voltage starts to run out.">
              <LineChart
                xLabel="milliseconds"
                yLabel="rpm"
                xDomain={[0, 130]}
                yDomain={[0, 3000]}
                legend
                series={[
                  { name: "48 V", color: INK.third, points: data.power48.map((r) => [r[0], r[1]] as [number, number]) },
                  { name: "52 V", color: INK.measured, points: data.power52.map((r) => [r[0], r[1]] as [number, number]) },
                ]}
              />
            </Figure>
          </div>
          <Prose className="mt-12">
            <p>
              The power drops off because the magnets make more voltage the faster it spins, until the supply can&apos;t push current in.
              It can only do this for a moment before the winding gets too hot.
            </p>
          </Prose>
        </Section>

        <Section n="10" title="Motors are instruments too!">
          <Prose>
            <p>
              If I push the current back and forth 440 times a second, the motor shakes at that speed and you hear an A.
              Changing the speed changes the note, so I wrote a program that plays songs on it. It can play more than one note at once.
            </p>
          </Prose>
          <div className="mt-10">
            <MotorSong />
          </div>
        </Section>

        <Section n="11" title="Spec sheet">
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
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-foreground/60">
            Everything electrical is measured on the bench. Torque per amp was measured with an arm on a scale up to 4 amps. Above that,
            torque is worked out from the current and checked against how fast the rotor speeds up. Currents are peak phase amps.
          </p>
        </Section>

        <Section n="12" title="What I learned">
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
              I kind of understand all these steps now. It makes a lot more sense to me why actuators are hard to make and why they cost
              what they do.
</p>
            <p>
              It&apos;s not done yet. I&apos;m still doing a lot more testing, and I really do want to build a robot arm from scratch with
              this actuator. But so far this motor has been a lot of fun.
</p>
          </Prose>
        </Section>

        {/* Next project */}
        {next && next.slug !== MOTOR_SLUG && (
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
      </div>
      </main>
    </div>
  )
}
