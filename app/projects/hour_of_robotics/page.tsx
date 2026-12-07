"use client"

import { useEffect } from "react"
import Link from "next/link"
import { ArrowLeft, ArrowUpRight } from "lucide-react"
import { projects } from "@/lib/projects"
import { HOME, Label, NotebookHeader, mono, splitTitle } from "@/components/notebook"
import { DEMO_URL, REPO_URL, ROBOHACKS_ASSETS, ROBOHACKS_SLUG, commitHours, commitNotes, photos, programSteps, specs } from "@/lib/robohacks"
import { trackEvent } from "@/lib/analytics"
import { cn } from "@/lib/utils"
import AnnotatedPhoto from "@/components/motor/annotated-photo"
import AutoVideo from "@/components/motor/auto-video"
import Architecture from "@/components/robohacks/architecture"
import CommitTimeline from "@/components/robohacks/commit-timeline"
import ProgramWalkthrough from "@/components/robohacks/program-walkthrough"
import type { MotorPhoto } from "@/lib/motor"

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

// Shorthands so every photo and clip on this page comes from the robohacks folder.
function Photo({ photo, className }: { photo: MotorPhoto; className?: string }) {
  return <AnnotatedPhoto photo={photo} className={className} base={ROBOHACKS_ASSETS} slug={ROBOHACKS_SLUG} />
}

function Clip({ file, label, className, sound = false, caption }: { file: string; label: string; className?: string; sound?: boolean; caption?: string }) {
  return (
    <figure>
      <AutoVideo file={file} label={label} className={className} base={ROBOHACKS_ASSETS} slug={ROBOHACKS_SLUG} sound={sound} />
      {caption && <figcaption className="mt-3 text-sm leading-relaxed text-foreground/70">{caption}</figcaption>}
    </figure>
  )
}

export default function HourOfRoboticsPage() {
  const index = projects.findIndex((p) => p.slug === ROBOHACKS_SLUG)
  const next = projects[(index + 1) % projects.length]

  useEffect(() => {
    trackEvent.projectView(ROBOHACKS_SLUG)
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
            <Label>Built with Filip Kujawa, Het Satasiya and Maxwell Henderson at RoboHacks at YC, April 2026</Label>
          </div>
          <h1 className="mt-3 max-w-5xl text-4xl font-semibold leading-[0.98] tracking-[-0.045em] sm:text-5xl md:text-7xl">Hour of Robotics</h1>
          <p className="mt-6 max-w-2xl text-lg leading-snug text-foreground/70 md:text-xl">
            Hour of Code reached hundreds of millions of people and changed who gets into programming. We think robotics needs that same
            inflection point, because right now the barrier to entry is just way too high.
          </p>
          <div className="mt-10 grid grid-cols-2 gap-x-6 gap-y-8 md:mt-14 md:grid-cols-4">
            <Stat value="2nd" label="Place at RoboHacks at YC" />
            <Stat value="72" label="Robot blocks we wrote" />
            <Stat value="~20" label="Blocks for a full pick and place" />
            <Stat value="16" label="Block categories" />
          </div>
        </header>

        <figure className="pb-10 md:pb-16">
          <div className="overflow-hidden rounded-2xl bg-muted" style={{ aspectRatio: "16 / 9" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`${ROBOHACKS_ASSETS}/cover.jpg`}
              srcSet={`${ROBOHACKS_ASSETS}/cover-sm.jpg 1200w, ${ROBOHACKS_ASSETS}/cover.jpg 2400w`}
              sizes="(max-width: 1200px) 100vw, 1200px"
              alt="A row of MARS robots lined up on a table at the event"
              className="h-full w-full object-cover"
              fetchPriority="high"
            />
          </div>
          <figcaption className="mt-3 text-sm leading-relaxed text-foreground/70">
            All of the robots lined up at RoboHacks.
          </figcaption>
        </figure>
      </div>

      <main className="mx-auto max-w-[1200px] px-4 pb-10 md:px-8">
        <Section n="01" title="The idea">
          <Prose>
            <p>
              So we built Hour of Robotics, a platform that lets anyone program real robots through a drag-and-drop interface like Scratch,
              running entirely in the browser. We built it at RoboHacks at YC in April 2026, and it took 2nd place.
            </p>
          </Prose>
          <div className="mt-10 grid items-start gap-6 md:grid-cols-[7fr_9fr] md:gap-8">
            <Photo photo={photos.teamYc} />
            <Photo photo={photos.tableSelfie} />
          </div>
        </Section>

        <Section n="02" title="The robot">
          <Prose>
            <p>
              The robot is the Innate MARS. It has LiDAR, two cameras in the head, a drive base, and a 6-DOF arm with
              another camera on the gripper. It runs ROS 2.
            </p>
            <p>
              Instead of throwing people into complex ROS terminals, we turned everything into visual blocks for movement, arm control,
              navigation, vision and speech, all backed by real ROS commands over WebSocket.
            </p>
          </Prose>
          <div className="mt-10">
            <Photo photo={photos.robotAndCube} />
          </div>
        </Section>

        <Section n="03" title="From blocks to the robot">
          <div className="grid items-start gap-6 md:grid-cols-[7fr_5fr] md:gap-10">
            <Clip file="blocks" label="Dragging movement and arm blocks into the editor" className="aspect-video" caption="Building a program, from our demo video." />
            <Prose>
              <p>
                You drag blocks in from 16 categories, from movement and the arm to sensors, speech, lights and loops. While you build, a
                panel shows the same program written out as Python, so you can see what the blocks would look like as code.
              </p>
            </Prose>
          </div>
          <Prose className="mt-12">
            <p>
              When you hit <strong>Run on MARS</strong>, an executor in the browser walks through the blocks one at a time. Loops, ifs and
              variables are worked out right there. Each robot block calls one method that publishes to a ROS topic, calls a service, or starts
              a skill on the robot, all through rosbridge.
            </p>
            <p>
              Values come back the same way, like where a tag is or what the battery is at, and every step gets printed to a console next to
              the blocks.
            </p>
          </Prose>
          <div className="mt-10">
            <Architecture />
          </div>
          <div className="mt-6 md:mt-8">
            <Photo photo={photos.uiLive} />
          </div>
        </Section>

        <Section n="04" title="Picking up a cube">
          <Prose>
            <p>
              The demo we cared about most was pick and place. Most teams couldn&apos;t get consistent pickups. We were doing it reliably with
              about 20 blocks.
            </p>
            <p>
              The cubes have an ArUco tag on every face. The head camera finds the cube, the robot turns and drives up to it, and then the
              camera on the arm takes a closer reading before the gripper goes down.
            </p>
            <p>
              This is the program we demoed with a few blocks taken out. Click any block, or hit Run to go through it.
            </p>
          </Prose>
          <div className="mt-10">
            <ProgramWalkthrough steps={programSteps} slug={ROBOHACKS_SLUG} />
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-foreground/60">
              The drawing is a diagram, and the distances in it are made up to show what each block does. The red line under each block is
              what the browser actually sends to the robot, taken from the code.
            </p>
          </div>

          <div className="mt-16 md:mt-24">
            <Clip file="overhead" label="The robot reaching out for a tag cube on the carpet" className="aspect-video" caption="Going for a cube, at normal speed." />
          </div>
          <div className="mt-6 grid items-start gap-6 md:mt-8 md:grid-cols-2 md:gap-8">
            <Clip file="pickup-close" label="Close up of the gripper coming down on a tag cube" className="aspect-video" caption="Close up. This is the shot in our demo video." />
            <Clip
              file="wrist-cam"
              label="The app's camera feed, first from the head and then from the arm, as the robot gets to a cube"
              className="aspect-video"
              caption="What the robot sees, first from the head camera and then from the arm camera, from our demo video."
            />
          </div>
          <div className="mt-6 grid gap-6 md:mt-8 md:grid-cols-[8fr_5fr] md:gap-8">
            <Photo photo={photos.uiArmcam} />
            <Photo photo={photos.tagCube} />
          </div>
        </Section>

        <Section n="05" title="Simulator first">
          <Prose>
            <p>
              Not every school can afford one of these robots, so we wanted it to be possible to do all of this in simulation. You can test
              everything in a full simulator with IK, collision detection and 3D visualization before touching hardware.
            </p>
            <p>
              The simulator gets the same block tree as the robot. It loads the MARS URDF, solves the arm with ikpy, checks it for collisions
              with FCL, and streams a Rerun 3D view back into the page. We made its IK match the robot&apos;s, and there is a tag cube in the
              scene that the simulated cameras can see, so the pick up program runs there too.
            </p>
          </Prose>
          <div className="mt-10 grid items-start gap-6 md:grid-cols-[7fr_5fr] md:gap-8">
            <Clip file="sim" label="A block program driving the robot and its arm in the 3D simulator" className="aspect-video" caption="Running a program in the simulator, from our demo video." />
            <Photo photo={photos.uiSim} />
          </div>
          <div className="mt-6 md:mt-8">
            <Photo photo={photos.uiProgram} />
          </div>
        </Section>

        <Section n="06" title="Safety, vision and voice">
          <Prose>
            <p>
              <strong>The most important thing we added on the robot side was safety and recovery.</strong> There is an E-stop that zeroes the
              velocity and turns off arm torque, and there are buttons to turn torque back on and clear arm faults. So when the arm stops
              because it hit a limit, you can get it going again from the page and run the program again.
            </p>
            <p>
              The vision blocks use OWLv2, so you can find an object like a &ldquo;red cup&rdquo; just by describing it. The speech blocks
              can talk and listen, so a program can wait for a voice command and check what was said. And there are blocks that ask a Gemma
              model running locally through Ollama, so there are no API costs.
            </p>
          </Prose>
          <div className="mt-10">
            <Clip file="voice" label="The robot moving its arm in a room full of people working at laptops" className="aspect-video" caption="The voice command part of our demo video." />
          </div>
        </Section>

        <Section n="07" title="The weekend">
          <Prose>
            <p>These are the commits in the repo from Friday night to the demo on Sunday.</p>
          </Prose>
          <div className="mt-10">
            <CommitTimeline hours={commitHours} notes={commitNotes} />
          </div>
          <div className="mt-6 grid items-start gap-6 md:mt-8 md:grid-cols-[5fr_7fr] md:gap-8">
            <Photo photo={photos.henryWatching} />
            <div className="space-y-6 md:space-y-8">
              <Photo photo={photos.working} />
              <Photo photo={photos.earlyTest} />
            </div>
          </div>
        </Section>

        <Section n="08" title="Demo">
          <div className="grid items-start gap-6 md:grid-cols-[7fr_5fr] md:gap-10">
            <Clip file="stage" label="Our team on stage next to the robot with our blocks on the projector" className="aspect-video" sound caption="Our live demo on stage, with our blocks up on the projector. Video from @DynamicWebPaige on X." />
            <Prose>
              <p>
                We demoed on stage on Sunday with the robot running our blocks live, and took 2nd place.
              </p>
              <p>
                We took concepts like inverse kinematics, SLAM, and computer vision, and made them feel simple. That&apos;s the goal.
              </p>
            </Prose>
          </div>
          <div className="mt-6 md:mt-8">
            <Photo photo={photos.presenting} />
          </div>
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
          <div className="mt-8 flex flex-wrap gap-3">
            <a
              href={REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackEvent.projectGithub(ROBOHACKS_SLUG, REPO_URL)}
              className="group inline-flex items-center gap-2 rounded-full border border-foreground/25 px-4 py-2 text-sm transition-colors hover:border-signal hover:text-signal"
            >
              Code on GitHub
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </a>
            <a
              href={DEMO_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackEvent.projectDemo(ROBOHACKS_SLUG, DEMO_URL)}
              className="group inline-flex items-center gap-2 rounded-full border border-foreground/25 px-4 py-2 text-sm transition-colors hover:border-signal hover:text-signal"
            >
              Demo video
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </a>
          </div>
        </Section>

        {/* Next project */}
        {next && next.slug !== ROBOHACKS_SLUG && (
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
