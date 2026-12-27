"use client"

import { useEffect } from "react"
import { ProgressiveAssembly } from "@/components/motor/motor-assembly"
import Link from "next/link"
import { ArrowLeft, ArrowUpRight } from "lucide-react"
import { projects } from "@/lib/projects"
import { HOME, Label, NotebookHeader, mono, splitTitle } from "@/components/notebook"
import { ROCKET_ASSETS, ROCKET_SLUG, a1Stages, lessons, photos, specs } from "@/lib/rocket"
import data from "@/lib/rocket-data.json"
import { trackEvent } from "@/lib/analytics"
import { cn } from "@/lib/utils"
import AnnotatedPhoto from "@/components/motor/annotated-photo"
import AutoVideo from "@/components/motor/auto-video"
import { INK, LineChart } from "@/components/motor/charts"
import ThrustVideo from "@/components/rocket/thrust-video"
import type { MotorPhoto } from "@/lib/motor"

const loadRocket = () => import("@/components/rocket/exploded-a1")

type Pts = [number, number][]
const burns = data.burns
const clip = (pts: Pts, x0: number, x1: number) => pts.filter(([t]) => t >= x0 && t <= x1)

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

// Shorthands so every photo and clip on this page comes from the rocket folder.
function Photo({ photo, className }: { photo: MotorPhoto; className?: string }) {
  return <AnnotatedPhoto photo={photo} className={className} base={ROCKET_ASSETS} slug={ROCKET_SLUG} />
}

function Clip({ file, label, className, sound = false, caption }: { file: string; label: string; className?: string; sound?: boolean; caption?: string }) {
  return (
    <figure>
      <AutoVideo file={file} label={label} className={className} base={ROCKET_ASSETS} slug={ROCKET_SLUG} sound={sound} />
      {caption && <figcaption className="mt-3 text-sm leading-relaxed text-foreground/70">{caption}</figcaption>}
    </figure>
  )
}

export default function RocketPage() {
  const index = projects.findIndex((p) => p.slug === ROCKET_SLUG)
  const next = projects[(index + 1) % projects.length]

  useEffect(() => {
    trackEvent.projectView(ROCKET_SLUG)
  }, [])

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
            <Label>Built from scratch with Het Satasiya, summer 2024</Label>
          </div>
          <h1 className="mt-3 max-w-5xl text-4xl font-semibold leading-[0.98] tracking-[-0.045em] sm:text-5xl md:text-7xl">Supersonic Rocket</h1>
          <p className="mt-6 max-w-2xl text-lg leading-snug text-foreground/70 md:text-xl">
            The summer before, we tried to build a rocket motor and failed. This summer we wanted redemption. We wanted a motor that was
            actually powerful, that we could put in a rocket and launch.
          </p>
          <div className="mt-10 grid grid-cols-2 gap-x-6 gap-y-8 md:mt-14 md:grid-cols-4">
            <Stat value="150" unit="N·s" label="Measured on our thrust stand" />
            <Stat value="151" unit="N·s" label="What the simulation said" />
            <Stat value="1.7" unit="s" label="Burn time" />
            <Stat value="76" unit="g" label="Of propellant we mixed ourselves" />
          </div>
        </header>

        <figure className="pb-10 md:pb-16">
          <div className="overflow-hidden rounded-2xl bg-muted" style={{ aspectRatio: "16 / 9" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`${ROCKET_ASSETS}/cover.jpg`}
              srcSet={`${ROCKET_ASSETS}/cover-sm.jpg 1200w, ${ROCKET_ASSETS}/cover.jpg 2400w`}
              sizes="(max-width: 1200px) 100vw, 1200px"
              alt="The rocket lifting off the launch pad on a column of fire"
              className="h-full w-full object-cover"
              fetchPriority="high"
            />
          </div>
          <figcaption className="mt-3 text-sm leading-relaxed text-foreground/70">
            Liftoff on August 17.
          </figcaption>
        </figure>
      </div>

      <main>
      <div className="mx-auto max-w-[1200px] px-4 pb-16 md:px-8 md:pb-24">
        <Section n="01" title="Redemption">
          <div className="grid items-center gap-10 md:grid-cols-2 md:gap-14">
          <Prose>
            <p>
              Het and I started building rocket motors the summer before and didn&apos;t get very far. This time the goal was a motor that
              was really powerful, but also one that would fit in a rocket so we could actually launch it somewhere.
            </p>
            <p>
              Step one was getting back to where we left off. Step two was measuring what we built, because if you can&apos;t measure the
              thrust there isn&apos;t really any point in having a motor. Everything below is in the order it happened, from the notes we kept
              on every production run and every test.
            </p>
          </Prose>
          <Photo photo={photos.overview} />
          </div>
        </Section>

        <Section n="02" title="Sugar motors">
          <Prose>
            <p>
              We started with KNSB, which is 65 percent sorbitol and 35 percent potassium nitrate. You mix them in an electric skillet so
              nothing sparks, melt it down and pour it into a PVC tube.
            </p>
            <p>
              At first we packed it in as a powder. That burned for a really long time, so we got a lot of flame and not much thrust, and the
              PVC got soft enough to squish with your fingers. Casting it melted with a rod down the middle fixed that. The hole lets it burn
              from the inside out, so more of it burns at once.
            </p>
          </Prose>
          <div className="mt-10 grid gap-6 md:grid-cols-2 md:gap-8">
            <Photo photo={photos.knsbPot} />
            <Photo photo={photos.knsbCast} />
          </div>

          <div className="mt-16 grid items-center gap-6 md:mt-24 md:grid-cols-[7fr_5fr] md:gap-10">
            <Clip
              file="test4-explosion"
              label="A motor on the thrust stand bursting and knocking over the blast brick, in slow motion"
              className="aspect-video"
              caption="Test 4, slowed down 8 times. The back of the motor let go, the motor shot out of the holder and the brick went over."
            />
            <Prose>
              <p>
                <strong>Then we tried adding gunpowder</strong> to make it burn hotter and faster. It did. The chamber pressure spiked and the
                ends blew out.
              </p>
              <p>
                On test 3 we filmed it at 240 frames a second and worked out the front plug left at about 40 mph and the back at over 100.
                Test 4 did the same thing and snapped the load cell in half. The glue at the back just couldn&apos;t hold that pressure.
              </p>
            </Prose>
          </div>

          <div className="mt-16 md:mt-24">
            <Photo photo={photos.petgAfter} className="mx-auto max-w-2xl" />
          </div>

          <Prose className="mt-12">
            <p>
              Once the casting worked we put a V1 motor on the thrust stand. It made real thrust, but way less than it should have. The
              simulation said D11 and we got a D6, with a specific impulse of 33 seconds. That is pretty abysmal.
            </p>
            <p>
              The shape of the curve says why. Thrust climbs for half a second, then the plastic nozzle melts, the throat gets bigger, and the
              pressure has nowhere to build.
            </p>
          </Prose>
          <div className="mt-8">
            <Figure title="Test 7, the V1 sugar motor" takeaway="It followed the simulation for half a second, then the nozzle melted.">
              <LineChart
                xLabel="seconds from ignition"
                yLabel="newtons"
                xDomain={[0, 2.5]}
                yDomain={[0, 18]}
                legend
                series={[
                  { name: "openMotor", color: INK.sim, points: data.sim.V1_D11 as Pts, dashed: true },
                  { name: "Measured", color: INK.measured, points: clip(burns.test7_v1.points as Pts, 0, 2.5), width: 1.75 },
                ]}
              />
            </Figure>
          </div>
        </Section>

        <Section n="03" title="Measuring it">
          <Prose>
            <p>
              The thrust stand is a load cell, which is a metal bar with strain gauges glued to it. When it bends their resistance changes. An
              amplifier reads that and a Raspberry Pi Pico logs it about 90 times a second. Then we plot it and get the total impulse and
              specific impulse.
            </p>
            <p>
              We use a Pico for basically everything electronic on this project. It is tiny and light, it can log data, and it doesn&apos;t
              draw much power, so we can also shove it in a rocket.
            </p>
          </Prose>
          <div className="mt-10 grid gap-6 md:grid-cols-[5fr_7fr] md:gap-8">
            <Photo photo={photos.standV1} />
            <Photo photo={photos.standBroken} />
          </div>
          <div className="mt-6 md:mt-8">
            <Photo photo={photos.standV2} className="mx-auto max-w-xl" />
          </div>

          <Prose className="mt-16 md:mt-24">
            <p>
              <strong>We also stopped using fuse.</strong> Fuse means lighting a really long string and running away, which is scary and
              boring. So we made igniters. Another Pico with a radio, and big batteries that push current through a wire until it glows and
              lights the motor.
            </p>
            <p>
              Four cells burned the wire out almost instantly. Three kept it red hot for the full five seconds. It worked from about 30 feet
              away, and we never had to recharge the batteries.
            </p>
          </Prose>
          <div className="mt-10 grid gap-6 md:grid-cols-[7fr_5fr] md:gap-8">
            <Photo photo={photos.igniterBoard} />
            <Photo photo={photos.igniterPcb} />
          </div>
          <div className="mt-6 md:mt-8">
            <Photo photo={photos.igniterPair} className="mx-auto max-w-3xl" />
          </div>
        </Section>

        <Section n="04" title="A first rocket">
          <div className="grid items-start gap-6 md:grid-cols-[4fr_8fr] md:gap-10">
            <Clip
              file="first-rocket"
              label="The small printed rocket lifting off a hillside in slow motion"
              className="aspect-[9/16]"
              caption="Liftoff, slowed down 8 times."
            />
            <div className="space-y-6 md:space-y-8">
              <Prose>
                <p>
                  In the middle of all the sugar motor testing we couldn&apos;t wait, so we printed a small rocket and put a sugar motor in it.
                  OpenRocket thought it would get to about 230 meters.
                </p>
                <p>It did go up. It also came back down with the back end melted, because the whole thing was made of plastic.</p>
              </Prose>
              <div className="grid grid-cols-2 gap-4 md:gap-6">
                <Photo photo={photos.firstRocketScale} />
                <Photo photo={photos.firstRocketMelted} />
              </div>
            </div>
          </div>
        </Section>

        <Section n="05" title="APCP">
          <Prose>
            <p>
              We didn&apos;t like how much thrust we were getting out of sugar, so we moved to APCP, ammonium perchlorate composite propellant.
              It is a simpler version of what the space shuttle boosters used. Ours is 70 percent ammonium perchlorate, 10 percent aluminum
              powder, and HTPB resin with a hardener to bind it.
            </p>
            <p>
              It doesn&apos;t melt like sugar. It is more like Play-Doh, so you pack it in instead of pouring it, and then it cures for 48
              hours. The resin fumes are really bad for you, so it gets mixed in respirators, goggles and gloves. Then it goes in a vacuum
              chamber to pull the bubbles out, because bubbles mean a weaker grain and an uneven burn.
            </p>
          </Prose>
          <div className="mt-10 grid gap-6 md:grid-cols-[7fr_5fr] md:gap-8">
            <Photo photo={photos.apcpPpe} />
            <Clip file="vacuum" label="Propellant bubbling in the vacuum chamber" className="aspect-[3/4]" caption="Pulling the air out in the vacuum chamber." />
          </div>
          <div className="mt-6 grid items-start gap-6 md:mt-8 md:grid-cols-[7fr_5fr] md:gap-8">
            <Clip file="timelapse" label="Time lapse of the two of us mixing a batch of propellant at the bench" className="aspect-video" caption="A time lapse of us mixing a batch." />
            <Photo photo={photos.coring} />
          </div>
        </Section>

        <Section n="06" title="The nozzle problem">
          <Prose>
            <p>
              The new motor is the one in the 3D view up top. An aluminum case, a converging-diverging nozzle we designed with openMotor, and
              an APCP grain. The propellant was the part we were scared of. The nozzle is what kept failing.
            </p>
            <p>
              <strong>The first aluminum nozzle was twice the size it should have been.</strong> We accidentally doubled it in CAD. When we lit
              it the pressure would build, drop, build and drop again, so the thrust kept toggling on and off. We thought it was the fuel until
              we checked the CAD.
            </p>
          </Prose>
          <div className="mt-10 grid items-start gap-6 md:grid-cols-[6fr_11fr] md:gap-8">
            <Photo photo={photos.oversizedNozzle} />
            <Photo photo={photos.nozzlePair} />
          </div>
          <div className="mt-6 md:mt-8">
            <ThrustVideo
              file="oversized-fire"
              measured={burns.apcp_oversized.points as Pts}
              sim={data.sim.A1 as Pts}
              ignition={2.431}
              duration={12}
              burnEnd={7.52}
              caption="The oversized nozzle on the thrust stand. The number is the load cell during this same burn. For the first four seconds the thrust keeps cutting in and out, and it never gets anywhere near the simulation."
            />
          </div>

          <Prose className="mt-12">
            <p>
              The right size nozzle worked, for about half a second. Then the throat melted. A bigger throat means less pressure, and less
              pressure means less thrust. You can watch it happen in the log.
            </p>
          </Prose>
          <div className="mt-8">
            <ThrustVideo
              file="aluminum-fire"
              measured={burns.apcp_aluminium.points as Pts}
              sim={data.sim.A1 as Pts}
              ignition={0.977}
              duration={6}
              burnEnd={2.6}
              caption="The aluminum nozzle burn from above. The number is the load cell during this same burn. Right around 0.6 seconds the throat lets go and the thrust falls off the simulation."
            />
          </div>
          <div className="mt-6 grid gap-6 md:mt-8 md:grid-cols-[5fr_7fr] md:gap-8">
            <Photo photo={photos.alMelted} />
            <Clip
              file="wall-of-fire"
              label="Close up of the aluminum nozzle firing in slow motion"
              className="aspect-[4/5]"
              caption="The same nozzle up close in slow motion. That flash about a third of the way in is the throat melting."
            />
          </div>

          <Prose className="mt-16 md:mt-24">
            <p>
              <strong>So we needed steel.</strong> Getting steel machined would have cost hundreds of dollars, so we found a company in China
              that would 3D print it out of metal. It is really heavy, and it rusts super easily because of all the surface area. But it
              worked.
            </p>
          </Prose>
          <div className="mt-10 grid gap-6 md:grid-cols-2 md:gap-8">
            <Photo photo={photos.steelNozzle} />
            <Clip file="steel-closeup" label="The steel nozzle firing, filmed up close" className="aspect-[9/16] max-h-[640px]" sound caption="The steel nozzle running. Turn the sound on for this one." />
          </div>
          <div className="mt-6 md:mt-8">
            <ThrustVideo
              file="steel-fire"
              readout="right"
              measured={burns.apcp_steel.points as Pts}
              sim={data.sim.A1 as Pts}
              ignition={1.4}
              duration={5}
              burnEnd={1.9}
              caption="The steel nozzle on the thrust stand. The number is what the load cell logged during this same burn, synced to the video."
            />
          </div>

          <div className="mt-10">
            <Figure title="Three nozzles, one simulation" takeaway="The steel nozzle is the first one that follows the simulation for the whole burn.">
              <LineChart
                height={340}
                xLabel="seconds from ignition"
                yLabel="newtons"
                xDomain={[0, 3]}
                yDomain={[0, 140]}
                legend
                series={[
                  { name: "openMotor", color: INK.sim, points: data.sim.A1 as Pts, dashed: true },
                  { name: "Steel", color: INK.measured, points: clip(burns.apcp_steel.points as Pts, 0, 3), width: 1.75 },
                  { name: "Aluminum", color: INK.second, points: clip(burns.apcp_aluminium.points as Pts, 0, 3), width: 1.5 },
                  { name: "Twice too big", color: INK.third, points: clip(burns.apcp_oversized.points as Pts, 0, 3), width: 1.25 },
                ]}
              />
              <p className="mt-3 text-sm leading-relaxed text-foreground/60">
                All three on the same thrust stand with the same propellant. The oversized one never builds pressure. The aluminum one melts at
                0.6 seconds. The steel one tracks the simulation to the end.
              </p>
            </Figure>
          </div>

          <Prose className="mt-12">
            <p>
              The steel burn came out to 150 newton-seconds. The simulation said 151. Peak thrust was 128 newtons against 133 simulated.
            </p>
            <p>
              We also weighed the motor before and after every fire. The steel nozzle motor lost 73.3 grams, which is how much propellant came
              out the back. 150 newton-seconds from 73.3 grams is a specific impulse of about 210 seconds.
            </p>
          </Prose>
          <div className="mt-10 grid grid-cols-2 gap-4 md:gap-8">
            <Photo photo={photos.weighBefore} />
            <Photo photo={photos.weighAfter} />
          </div>
          <div className="mt-6 md:mt-8">
            <Photo photo={photos.steelAfter} className="mx-auto max-w-2xl" />
          </div>
        </Section>

      </div>

      {/* Exploded view */}
      <div id="assembly" className="scroll-mt-14">
        <div className="mx-auto max-w-[1400px]">
          <ProgressiveAssembly stages={a1Stages} assetRoot={ROCKET_ASSETS} loadViewer={loadRocket}
            modelUrl={`${ROCKET_ASSETS}/assembly.glb`} />
        </div>
      </div>

      <div className="mx-auto max-w-[1200px] px-4 md:px-8 pb-10">
        <Section n="07" title="Building the rocket">
          <Prose>
            <p>
              We wanted something light, since the motor alone is over 200 grams, and simple to build. A lot of rocket kits take more than 10
              hours to put together. So we found a pretty basic kit that our motor could fit in.
            </p>
            <p>
              It still didn&apos;t fit. The kit was made for a different motor, so we redesigned almost every part except the body tube and the
              fins, cut down the fins and the nose cone, and printed a motor mount instead of gluing in the wooden rings.
            </p>
          </Prose>
          <div className="mt-10">
            <Photo photo={photos.flatlay} />
          </div>
          <div className="mt-6 grid gap-6 md:mt-8 md:grid-cols-2 md:gap-8">
            <Photo photo={photos.motorMount} />
            <Photo photo={photos.chuteElectronics} />
          </div>
          <Prose className="mt-12">
            <p>
              <strong>Then we realized it would fall straight down to its death</strong> without a parachute. So there is another Pico in the
              body tube with a barometric pressure sensor. Pressure drops as it climbs, so the code watches for the highest point. Once it starts
              coming down, a servo pushes the nose cone off and the streamer comes out. It runs off one 18650 cell, and there is an AirTag in
              there in case it goes missing.
            </p>
          </Prose>
          <div className="mt-10">
            <Photo photo={photos.rocketAssembled} className="mx-auto max-w-xl" />
          </div>
        </Section>

        <Section n="08" title="Launch">
          <Clip
            file="launch"
            label="Lighting the fuse, running away, and the rocket lifting off"
            className="aspect-video"
            sound
            caption="August 17. The wireless igniter didn't connect, probably because one end was sitting in the grass, so it was back to fuse. Barely any fuse."
          />
          <div className="mt-10 grid items-start gap-6 md:grid-cols-[4fr_8fr] md:gap-10">
            <Clip file="trail" label="The smoke trail going straight up and then corkscrewing" className="aspect-[9/16]" sound caption="Straight up, then the trail starts to corkscrew." />
            <Prose>
              <p>
                It went really, really high. Then it came down in pieces. Our 3D print broke, the launch lug came off, and the nose cone popped
                off, we think by accident. It flipped over and there were so many Gs that the epoxy couldn&apos;t hold the fins on.
              </p>
              <p>
                We found the nose cone in someone&apos;s yard. We never found the motor. The flight computer was still running when it landed,
                and we were surprised all the solder joints held.
              </p>
              <p>
                <strong>Then we found out it hadn&apos;t recorded anything.</strong> We left the logger on for so long before launch that it
                filled its storage, so by the time it actually flew there was no room left. So we went frame by frame through videos of the
                launch from a few different angles. That put it at about Mach 1.2, so it did break Mach 1, which was the big goal.
              </p>
            </Prose>
          </div>
        </Section>

        <Section n="09" title="A side quest">
          <Prose>
            <p>
              I was at Target and saw an RC muscle car that looked like Dom Toretto&apos;s car from Fast &amp; Furious. We wanted to make
              it like his car, but with a rocket engine on it. So we took the motor out, 3D printed a mount angled so the thrust would push it
              straight, and strapped a rocket motor to the roof. We forgot to glue the steering straight, so it turned, jumped into the air
              and started doing really crazy circles.
            </p>
          </Prose>
          <div className="mt-10">
            <Clip file="rocket-car" label="The rocket powered RC car lighting off and spinning in circles in a parking lot" className="aspect-video" sound />
          </div>
          <div className="mt-6 grid items-start gap-6 md:mt-8 md:grid-cols-[16fr_9fr] md:gap-8">
            <Photo photo={photos.rocketCar} />
            <Photo photo={photos.rocketCarScale} />
          </div>
        </Section>

        <Section n="10" title="Spec sheet">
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
            Impulse and thrust are from the load cell on the steel nozzle burn. The simulated numbers are from openMotor with the same
            grain and nozzle. Top speed is an estimate from frame by frame analysis of the launch videos, since the flight computer didn&apos;t
            record the flight.
          </p>
        </Section>

        <Section n="11" title="What we learned">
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
              Next summer the plan is a liquid motor, or at least thrust vector control. Mostly because attaching more code to things makes
              them more fun.
            </p>
          </Prose>
        </Section>

        {/* Next project */}
        {next && next.slug !== ROCKET_SLUG && (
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
