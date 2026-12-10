import { Camera, ChartNoAxesColumn, Grid3x3, Keyboard, Lock, ShieldCheck, Target } from "lucide-react";
import Link from "next/link";
import { HeroHand } from "@/components/landing/hero-hand";
import { LandingNav } from "@/components/landing/landing-nav";
import { ModelFacts, PreviewDemo } from "@/components/landing/preview-demo";
import { AppMotionConfig } from "@/components/layout/motion-preference";
import { Logo } from "@/components/layout/logo";
import { ButtonLink } from "@/components/ui/button";

const STAGES = [
  {
    word: "See",
    title: "Your camera finds your hand",
    text: "MediaPipe's hand tracker runs inside your browser and places 21 points on your hand, from the wrist to each fingertip, many times a second.",
  },
  {
    word: "Recognize",
    title: "A model reads the shape",
    text: "The points are scaled to your hand's size and position, then a forest of decision trees votes on the letter. Readings are smoothed over time, so a sign has to hold steady to count.",
  },
  {
    word: "Learn",
    title: "Practice turns into progress",
    text: "Guided sessions check each sign, show the reference shape when you miss, and track which letters you have learned and which need another look.",
  },
];

export default function Home() {
  return (
    <AppMotionConfig>
      <LandingNav />
      <main id="main" className="overflow-x-clip">
        {/* ---------------------------------------------------------- hero */}
        <section className="relative isolate">
          <div className="grid-texture absolute inset-0 -z-10 [mask-image:radial-gradient(70%_60%_at_70%_40%,black,transparent)]" aria-hidden="true" />
          <div className="mx-auto grid min-h-[100svh] max-w-6xl items-center gap-6 px-5 pb-16 pt-28 lg:grid-cols-[minmax(0,12fr)_minmax(0,9fr)] lg:pt-20">
            <div>
              <h1 className="font-display text-[clamp(2.75rem,1.2rem+4.6vw,5.6rem)] font-medium leading-[0.98] tracking-[-0.035em]">
                <span className="hero-line block">Speak with</span>
                <span className="hero-line block [animation-delay:90ms]">your hands.</span>
                <span className="hero-line mt-[0.18em] block text-[0.52em] leading-[1.08] tracking-[-0.02em] text-lavender [animation-delay:220ms]">Connect without limits.</span>
              </h1>
              <p className="hero-fade mt-8 max-w-md text-lg text-muted">
                Learn the ASL fingerspelling alphabet with your webcam. SIGN-LEARN tracks your hand in the browser, reads each letter you sign, and coaches you until it sticks.
              </p>
              <div className="hero-fade mt-9 flex flex-wrap gap-3 [animation-delay:120ms]">
                <ButtonLink href="/dashboard" variant="primary" size="lg">
                  Start learning
                </ButtonLink>
                <ButtonLink href="/live" size="lg">
                  <Camera size={18} /> Try live recognition
                </ButtonLink>
              </div>
              <p className="hero-fade mt-6 flex items-center gap-2 text-sm text-faint [animation-delay:200ms]">
                <ShieldCheck size={15} className="text-emerald" /> Video never leaves your device. No account needed.
              </p>
            </div>
            <div className="relative mx-auto w-full max-w-[560px] lg:max-w-none">
              <HeroHand />
            </div>
          </div>
        </section>

        {/* ------------------------------------------- see / recognize / learn */}
        <section id="learn" className="scroll-mt-24 border-t border-line">
          <div className="mx-auto max-w-6xl px-5 py-24 lg:py-32">
            <h2 className="max-w-2xl font-display text-4xl font-medium tracking-tight">From a raised hand to a learned letter, in three steps.</h2>
            <ol className="mt-16 space-y-14 lg:space-y-0">
              {STAGES.map((s, n) => (
                <li key={s.word} className="grid gap-4 border-t border-line pt-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-12 lg:py-10">
                  <p className="font-display text-[clamp(2.6rem,1.4rem+4vw,5rem)] font-medium leading-none tracking-[-0.04em]">
                    <span className="mr-4 align-top text-base font-normal tracking-normal text-faint num">{n + 1}</span>
                    <span className="bg-gradient-to-r from-text via-lavender to-ice bg-clip-text text-transparent">{s.word}</span>
                  </p>
                  <div className="lg:pt-3">
                    <h3 className="text-xl font-medium">{s.title}</h3>
                    <p className="mt-2 max-w-md text-muted">{s.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ------------------------------------------------------- features */}
        <section id="product" className="scroll-mt-24 border-t border-line bg-ink-1/40">
          <div className="mx-auto max-w-6xl px-5 py-24 lg:py-32">
            <h2 className="max-w-xl font-display text-4xl font-medium tracking-tight">Five ways to work on your signing.</h2>
            <div className="mt-14 grid gap-4 md:grid-cols-6">
              <Link href="/live" className="group surface relative overflow-hidden p-7 transition-colors hover:border-violet/50 md:col-span-4 md:row-span-2 md:min-h-[26rem]">
                <div className="pointer-events-none absolute -right-20 -top-24 size-80 rounded-full bg-violet/25 blur-3xl transition-opacity group-hover:opacity-80" aria-hidden="true" />
                <Camera size={22} className="text-cyan" />
                <h3 className="mt-5 font-display text-3xl font-medium">Live recognition</h3>
                <p className="mt-3 max-w-md text-muted">
                  Hold up a letter and watch the skeleton track your hand. See the top three readings, how strongly the model&apos;s trees agree, and the shape it expects. Switch on technical details for frame rate and model timings.
                </p>
                <p className="mt-8 text-sm text-cyan">Open Live recognition</p>
              </Link>
              <Link href="/spell" className="surface p-6 transition-colors hover:border-violet/50 md:col-span-2">
                <Keyboard size={20} className="text-cyan" />
                <h3 className="mt-4 text-lg font-medium">Fingerspelling</h3>
                <p className="mt-1.5 text-sm text-muted">Spell words letter by letter into a text box you can copy. Hold a sign to type it.</p>
              </Link>
              <Link href="/practice" className="surface p-6 transition-colors hover:border-violet/50 md:col-span-2">
                <Target size={20} className="text-cyan" />
                <h3 className="mt-4 text-lg font-medium">Practice studio</h3>
                <p className="mt-1.5 text-sm text-muted">Eight session types, from first letters to a sixty-second sprint, with streaks and XP.</p>
              </Link>
              <Link href="/alphabet" className="surface p-6 transition-colors hover:border-violet/50 md:col-span-3">
                <Grid3x3 size={20} className="text-cyan" />
                <h3 className="mt-4 text-lg font-medium">Alphabet explorer</h3>
                <p className="mt-1.5 text-sm text-muted">Every letter as a 3D hand you can rotate, built from real landmark data, with the mistakes people make most.</p>
              </Link>
              <Link href="/progress" className="surface p-6 transition-colors hover:border-violet/50 md:col-span-3">
                <ChartNoAxesColumn size={20} className="text-cyan" />
                <h3 className="mt-4 text-lg font-medium">Learning analytics</h3>
                <p className="mt-1.5 text-sm text-muted">Accuracy per letter, daily activity and weak spots, based on how you actually did. Export it any time.</p>
              </Link>
            </div>
          </div>
        </section>

        {/* -------------------------------------------------------- preview */}
        <section className="border-t border-line">
          <div className="mx-auto grid max-w-6xl gap-12 px-5 py-24 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center lg:py-32">
            <div>
              <h2 className="font-display text-3xl font-medium tracking-tight">What the live studio shows you</h2>
              <p className="mt-4 text-muted">The letter it reads, the shape it expects, and how sure it is. Hold a sign steady and a ring fills; when it completes, the letter is accepted.</p>
              <ButtonLink href="/live" variant="primary" className="mt-8">
                <Camera size={17} /> Use your camera
              </ButtonLink>
            </div>
            <PreviewDemo />
          </div>
        </section>

        {/* ---------------------------------------------------- the model */}
        <section className="border-t border-line bg-ink-1/40">
          <div className="mx-auto max-w-6xl px-5 py-24 lg:py-32">
            <h2 className="max-w-2xl font-display text-4xl font-medium tracking-tight">A real model, with its limits stated.</h2>
            <div className="mt-14">
              <ModelFacts />
            </div>
            <div className="mt-14 grid gap-8 text-sm text-muted md:grid-cols-3">
              <p>
                <span className="block text-base font-medium text-text">It reads still hand shapes.</span>
                J and Z are traced in the air. The model only sees single frames, so for those two it checks the hand shape, not the movement.
              </p>
              <p>
                <span className="block text-base font-medium text-text">It is a fingerspelling coach.</span>
                ASL is a full language with its own grammar, facial expressions and thousands of signs. This app teaches the alphabet. It does not translate ASL.
              </p>
              <p>
                <span className="block text-base font-medium text-text">Its training photos are limited.</span>
                The dataset shows a small number of hands against similar backgrounds. Good light and a plain background help it read your hand.
              </p>
            </div>
          </div>
        </section>

        {/* -------------------------------------------------------- privacy */}
        <section className="border-t border-line">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-24 lg:grid-cols-2 lg:py-32">
            <div>
              <Lock size={26} className="text-emerald" />
              <h2 className="mt-6 font-display text-4xl font-medium tracking-tight">Your camera stays yours.</h2>
            </div>
            <ul className="space-y-5 text-muted">
              {[
                ["Processed on your device", "Hand tracking and recognition run in this browser tab. No video, images or hand points are uploaded."],
                ["Off when you leave", "The camera turns off as soon as you leave a camera page or switch tabs."],
                ["No account, no tracking", "Your practice history is stored in this browser. Export it or delete it from the Progress page."],
              ].map(([t, d]) => (
                <li key={t} className="flex gap-4 border-t border-line pt-5">
                  <ShieldCheck size={20} className="mt-0.5 shrink-0 text-emerald" />
                  <div>
                    <p className="font-medium text-text">{t}</p>
                    <p className="mt-1 text-sm">{d}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ------------------------------------------------------------ CTA */}
        <section className="relative isolate overflow-hidden border-t border-line">
          <div className="absolute inset-0 -z-10 bg-[radial-gradient(50%_70%_at_50%_100%,rgb(124_92_255/0.3),transparent_70%)]" aria-hidden="true" />
          <div className="mx-auto max-w-4xl px-5 py-28 text-center lg:py-40">
            <h2 className="font-display text-4xl font-medium tracking-tight">Your hands have a language. Start discovering it.</h2>
            <ButtonLink href="/dashboard" variant="primary" size="lg" className="mt-10">
              Start learning
            </ButtonLink>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-8 text-sm text-faint sm:flex-row sm:items-center sm:justify-between">
          <Logo />
          <p>Built for learning the ASL alphabet. Not a translation tool.</p>
        </div>
      </footer>
    </AppMotionConfig>
  );
}
