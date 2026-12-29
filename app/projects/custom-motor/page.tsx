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
  const burst = data.burst.filter((r) => r[0] <= 330)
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
            <Stat value="12 / 14" label="Slots and poles" />
            <Stat value="240" label="Turns of wire, by hand" />
            <Stat value="1.57" unit="N·m" label="Peak torque on the bench" />
            <Stat value="2,605" unit="rpm" label="Top speed on 48 V" />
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
            <BurstVideo>
              <Figure title="One acceleration burst" takeaway="300 to 1,200 rpm in 39 ms at about 11 amps, then back down.">
                <LineChart
                  height={240}
                  xLabel="milliseconds"
                  yLabel="rpm"
                  xDomain={[0, 330]}
                  yDomain={[0, 1300]}
                  series={[{ name: "Speed", color: INK.measured, points: burst.map((r) => [r[0], r[1]] as [number, number]) }]}
                />
                <div className="mt-2">
                  <LineChart
                    height={180}
                    xLabel="milliseconds"
                    yLabel="amps"
                    xDomain={[0, 330]}
                    yDomain={[-14, 14]}
                    series={[{ name: "Current", color: INK.second, points: burst.map((r) => [r[0], r[2]] as [number, number]), width: 1.25 }]}
                  />
                </div>
                <p className="mt-3 text-sm leading-relaxed text-foreground/60">
                  One burst as the controller logged it, at 8,000 samples a second, from a later run of the same test. Positive current speeds it up and negative current
                  brakes it.
                </p>
              </Figure>
            </BurstVideo>
          </div>
          <div className="mt-6 md:mt-8">
            <AnnotatedPhoto photo={photos.bench} className="mx-auto max-w-4xl" />
          </div>
        </Section>

        <Section n="08" title="Simulation vs. measured">
          <Prose>
            <p>
              I had a simulation of this exact motor, so I wanted to see how close it was. I ran 17 tests in one afternoon.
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
            <Figure title="Torque linearity" takeaway="Acceleration rises in a straight line with current up to 11 amps, so the steel isn't saturating.">
              <LineChart
                xLabel="amps"
                yLabel="rev/s²"
                xDomain={[0, 12]}
                yDomain={[0, 420]}
                series={[
                  { name: "Straight line", color: INK.sim, points: [[0.95, 0], [12, 418]], dashed: true, labelAt: "none" },
                  { name: "Measured", color: INK.measured, points: linearity, dots: true, line: false },
                ]}
              />
            </Figure>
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

          <Prose className="mt-12">
            <p>
              <strong>Why is the flux low?</strong> Mostly the stack height. The simulation assumed a 25.4 mm stack, the same length as the
              magnets. I ended up gluing 30 plates, which is 22.9 mm, so there is about 10 percent less steel in the field than the
              simulation had. The rest is probably a slightly bigger air gap than 1.2 mm and magnets a little under their datasheet
              strength. The plates being shorted together could also play a part, but the back-EMF stays in a straight line with speed,
              so I think that shows up more as loss than as missing flux.
</p>
            <p>
              Cogging is about four times what the simulation predicted. An ideal 12 slot, 14 pole motor only cogs 84 times per turn, and
              that part is small, like the simulation said. Most of what I measured is at 12, 14, 24 and 28 times per turn. Those show up
              when the teeth or magnets aren&apos;t identical, which makes sense for something glued together by hand.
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

          <Prose className="mt-12">
            <p>
              That loss is mostly from the steel. Proper motor laminations are thin silicon steel. I used plain mild steel more than twice
              as thick because it was easy to get laser cut. The simulation predicted about the same torque with more loss at speed, and
              that is what I measured.
            </p>
            <p>
              The plates also aren&apos;t insulated from each other like I thought they would be. When I checked with a multimeter, I
              measured continuity between the top plate and the bottom plate. So the epoxy didn&apos;t isolate them, and current can flow
              from plate to plate. That is exactly what laminations are supposed to prevent, so some of this loss is probably from that.
</p>
            <p>
              I also ran heating tests. Holding 8 amps with the rotor stalled took the winding from room temperature to 75 °C in five
              minutes. At 11 amps it went up 56 degrees in one minute. There is no temperature sensor in the motor, so the test script
              calculates the temperature from the change in the copper&apos;s resistance.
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
              One thing went wrong. After the heating tests, the motor needed more and more current to hold the same speed and then
              couldn&apos;t hold it at all. The encoder offset had shifted by 82 electrical degrees, so the controller was driving the coils
              at the wrong time. I don&apos;t know yet what moved. I adjusted the encoder, checked that the offset stayed within a degree,
              and reran the test.
</p>
          </Prose>
        </Section>

        <Section n="09" title="Spec sheet">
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
            Everything electrical is measured on the bench. Torque figures come from current and the measured torque constant, since I
            don&apos;t have a torque sensor yet. Currents are peak phase amps.
          </p>
        </Section>

        <Section n="10" title="What I learned">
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
