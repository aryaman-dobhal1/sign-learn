"use client";

import { ArrowLeft, Eye, Flame, Pause, Play, RotateCcw, SkipForward, Sparkles, Square, Target, Timer, Trophy } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { CameraStage } from "@/components/camera/camera-stage";
import { HandFigure } from "@/components/hand-visualization/hand-figure";
import { useReferences } from "@/components/hand-visualization/references";
import { Dial } from "@/components/recognition/readout";
import { Button } from "@/components/ui/button";
import { checkAchievements } from "@/features/achievements/achievements";
import type { FrameResult } from "@/features/computer-vision/engine";
import { type Attempt, db, today } from "@/features/learning-analytics/db";
import { letterStats, levelFor, needsWork, totalXp } from "@/features/learning-analytics/stats";
import { LETTER_IDS, signInfo, signSlug } from "@/features/model-inference/labels";
import { DIFFICULTY, type Difficulty, makePlan, missMessage, type Mode, MODES, type Plan, xpFor } from "@/features/practice/plan";
import { HoldGate } from "@/features/recognition/stabilizer";
import { useHistory } from "@/hooks/use-history";
import { useFrame, useVision } from "@/hooks/use-vision";
import { cn } from "@/lib/cn";
import { play } from "@/lib/sound";
import { useSettings } from "@/stores/settings";

// ---------------------------------------------------------------- setup

function Setup({ onStart }: { onStart: (plan: Plan) => void }) {
  const difficulty = useSettings((s) => s.difficulty);
  const setSettings = useSettings((s) => s.set);
  const history = useHistory();
  const [mode, setMode] = useState<Mode>("beginner");
  const [custom, setCustom] = useState<string[]>([]);

  // /practice?letters=A,B opens a custom set (linked from the alphabet pages).
  useEffect(() => {
    // Read after hydration: the server render has no URL to read.
    const ids = new URLSearchParams(window.location.search).get("letters")?.split(",").filter((id) => LETTER_IDS.includes(id)) ?? [];
    if (ids.length) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time sync from the URL after hydration
      setMode("custom");
      setCustom(ids);
    }
  }, []);

  const best = useMemo(() => {
    const out: Record<string, number> = {};
    for (const s of history?.sessions ?? []) out[s.mode] = Math.max(out[s.mode] ?? 0, s.correct);
    return out;
  }, [history]);
  const dailyDone = history?.sessions.some((s) => s.day === today() && s.mode.startsWith("daily:"));

  const start = () => {
    const stats = letterStats(history?.attempts ?? [], LETTER_IDS);
    const weak = Object.values(stats)
      .filter(needsWork)
      .sort((a, b) => a.accuracy - b.accuracy)
      .map((s) => s.id);
    const plan = makePlan(mode, difficulty, { custom, weak, day: today() });
    if (!plan.challenges.length) return toast.error("Pick at least one letter for your custom set.");
    onStart(plan);
  };

  const effective: Difficulty = mode === "beginner" ? "beginner" : difficulty;
  const rules = DIFFICULTY[effective];

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="font-display text-3xl font-medium tracking-tight">Practice</h1>
      <p className="mt-1.5 max-w-2xl text-muted">Pick a session. Each sign is checked by the same recognition you see in Live, and every result is saved on this device only.</p>

      <div role="radiogroup" aria-label="Practice mode" className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {MODES.map((m) => {
          const key = `${m.id}:${m.id === "beginner" ? "beginner" : difficulty}`;
          return (
            <button
              key={m.id}
              role="radio"
              aria-checked={mode === m.id}
              onClick={() => setMode(m.id)}
              className={cn(
                "group relative flex flex-col sm:min-h-36 rounded-2xl border p-4 text-left transition-colors",
                mode === m.id ? "border-violet/70 bg-violet/10" : "border-line bg-ink-1/60 hover:border-line-strong hover:bg-ink-2/60",
              )}
            >
              <span className="flex items-center justify-between gap-2 font-medium">
                {m.title}
                {m.id === "daily" && dailyDone && <span className="rounded-full bg-emerald/15 px-2 py-0.5 text-[11px] font-normal text-emerald">Done today</span>}
              </span>
              <span className="mt-1.5 text-sm text-muted">{m.description}</span>
              {best[key] > 0 && <span className="num mt-auto pt-3 text-xs text-faint">Best: {best[key]} correct</span>}
            </button>
          );
        })}
      </div>

      {mode === "custom" && (
        <fieldset className="surface mt-4 p-5">
          <legend className="sr-only">Letters for your custom set</legend>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm">Letters to drill</p>
            <div className="flex gap-2">
              <Button size="sm" variant="ghost" onClick={() => setCustom(LETTER_IDS)}>
                All
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setCustom([])}>
                None
              </Button>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-7 gap-1.5 sm:grid-cols-[repeat(13,minmax(0,1fr))]">
            {LETTER_IDS.map((id) => {
              const on = custom.includes(id);
              return (
                <button
                  key={id}
                  aria-pressed={on}
                  onClick={() => setCustom((c) => (on ? c.filter((x) => x !== id) : [...c, id]))}
                  className={cn("aspect-square rounded-lg border font-display text-lg transition-colors", on ? "border-cyan/60 bg-cyan/15 text-ice" : "border-line text-muted hover:border-line-strong")}
                >
                  {id}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      <div className="surface mt-4 flex flex-col gap-5 p-5 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-sm">Difficulty</p>
          <div role="radiogroup" aria-label="Difficulty" className="mt-2 inline-flex rounded-full border border-line p-1">
            {(["beginner", "intermediate", "advanced"] as const).map((d) => (
              <button
                key={d}
                role="radio"
                aria-checked={effective === d}
                disabled={mode === "beginner"}
                onClick={() => setSettings({ difficulty: d })}
                className={cn("rounded-full px-4 py-1.5 text-sm capitalize transition-colors disabled:cursor-not-allowed", effective === d ? "bg-text text-ink-0" : "text-muted enabled:hover:text-text")}
              >
                {d}
              </button>
            ))}
          </div>
          <p className="mt-2 max-w-md text-xs text-faint">
            {rules.limitMs ? `${rules.limitMs / 1000} s per sign` : "No time limit"}
            {", "}
            {rules.reference === "shown" ? "reference shape always visible" : rules.reference === "hint" ? "reference shape behind a hint" : "no reference shape"}
            {mode === "words" ? `, ${rules.wordLength[0]}–${rules.wordLength[1]} letter words` : ""}. Recognition is equally strict at every level.
          </p>
        </div>
        <Button variant="primary" size="lg" onClick={start}>
          <Play size={17} /> Start session
        </Button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- session

interface Result {
  target: string;
  correct: boolean;
  recognised: string | null;
  ms: number;
  hinted: boolean;
}

interface Live {
  ci: number; // challenge index
  li: number; // letter index within the challenge
  targetMs: number; // time spent on the current sign
  sessionMs: number;
  missed: boolean;
  missedAs: string | null;
  hinted: boolean;
  streak: number;
  bestStreak: number;
  xp: number;
  results: Result[];
  advancing: boolean;
  lastFrame: number | null;
  done: boolean;
}

const fresh = (): Live => ({ ci: 0, li: 0, targetMs: 0, sessionMs: 0, missed: false, missedAs: null, hinted: false, streak: 0, bestStreak: 0, xp: 0, results: [], advancing: false, lastFrame: null, done: false });

function Session({ plan, onExit, onFinish }: { plan: Plan; onExit: () => void; onFinish: (r: Live, startedAt: number) => void }) {
  const { engine, snapshot } = useVision();
  const holdMs = useSettings((s) => s.holdMs);
  const rules = DIFFICULTY[plan.difficulty];
  const { data: refs } = useReferences();
  const [s, setView] = useState<Live>(fresh);
  const [hold, setHold] = useState(0);
  const [paused, setPaused] = useState(false);
  const [showRef, setShowRef] = useState(rules.reference === "shown");
  const [pop, setPop] = useState<{ id: number; xp: number } | null>(null);
  const live = useRef<Live>(fresh());
  const gate = useRef(new HoldGate({ holdMs, releaseMs: 250 }));
  const accent = useRef<string | null>(null);
  const startedAt = useRef(0);
  const pausedRef = useRef(false);
  useEffect(() => {
    gate.current.options.holdMs = holdMs;
  }, [holdMs]);
  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);
  useEffect(() => {
    startedAt.current = Date.now();
  }, []);
  /** Render from a copy of the session state, which the frame loop mutates. */
  const bump = useCallback(() => setView({ ...live.current, results: [...live.current.results] }), []);
  /** The sign being asked for right now (read in callbacks, never stale). */
  const currentTarget = useCallback(() => plan.challenges[live.current.ci]?.targets[live.current.li] ?? null, [plan]);

  const challenge = plan.challenges[s.ci];
  const target = challenge?.targets[s.li] ?? null;

  const finish = useCallback(() => {
    const st = live.current;
    if (st.done) return;
    st.done = true;
    onFinish(st, startedAt.current);
  }, [onFinish]);

  const record = useCallback(
    (r: Result) => {
      live.current.results.push(r);
      const a: Attempt = { at: Date.now(), day: today(), target: r.target, recognised: r.recognised, correct: r.correct, ms: r.ms, hinted: r.hinted, mode: `${plan.mode}:${plan.difficulty}` };
      void db.attempts.add(a);
    },
    [plan],
  );

  /** Move to the next sign (or the next challenge, or the end). */
  const advance = useCallback(
    (delay = 0) => {
      const st = live.current;
      st.advancing = true;
      const go = () => {
        const ch = plan.challenges[st.ci];
        if (ch && st.li + 1 < ch.targets.length) st.li++;
        else {
          st.ci++;
          st.li = 0;
          if (ch?.word && !st.missed) play("complete");
        }
        st.targetMs = 0;
        st.missed = false;
        st.missedAs = null;
        st.hinted = false;
        st.advancing = false;
        gate.current.reset();
        setShowRef(rules.reference === "shown");
        if (st.ci >= plan.challenges.length) finish();
        bump();
      };
      if (delay) setTimeout(go, delay);
      else go();
    },
    [plan, rules.reference, finish, bump],
  );

  const miss = useCallback(
    (recognised: string | null) => {
      const st = live.current;
      const target = currentTarget();
      if (st.missed || !target) return;
      st.missed = true;
      st.missedAs = recognised;
      st.streak = 0;
      record({ target, correct: false, recognised, ms: st.targetMs, hinted: st.hinted });
      play("miss");
      if (rules.reference !== "hidden" || plan.oneShot) setShowRef(true);
      bump();
    },
    [currentTarget, record, rules.reference, plan.oneShot, bump],
  );

  const onFrame = useCallback(
    (frame: FrameResult) => {
      const st = live.current;
      const target = currentTarget();
      if (pausedRef.current || st.done || st.advancing || !target) {
        st.lastFrame = null;
        return;
      }
      // Clock only runs while frames arrive: pausing or hiding the tab freezes it.
      const dt = st.lastFrame === null ? 0 : Math.min(200, frame.time - st.lastFrame);
      st.lastFrame = frame.time;
      st.targetMs += dt;
      st.sessionMs += dt;

      if (plan.durationMs && st.sessionMs >= plan.durationMs) return finish();

      const accepted = gate.current.update(frame.time, frame.reading);
      const p = gate.current.progress(frame.reading);
      setHold((h) => (Math.abs(p - h) > 0.04 || p === 0 ? p : h));

      if (accepted && signInfo(accepted)?.kind === "letter") {
        if (accepted === target) {
          if (!st.missed) {
            st.streak++;
            st.bestStreak = Math.max(st.bestStreak, st.streak);
            const xp = xpFor({ hinted: st.hinted, streak: st.streak });
            st.xp += xp;
            record({ target, correct: true, recognised: accepted, ms: st.targetMs, hinted: st.hinted });
            setPop({ id: frame.time, xp });
          }
          play("correct");
          accent.current = "rgba(61, 217, 164, 0.95)";
          setTimeout(() => (accent.current = null), 420);
          advance(450);
          bump();
          return;
        }
        miss(accepted);
        if (plan.oneShot) advance(1800);
        return;
      }

      if (rules.limitMs && st.targetMs >= rules.limitMs) {
        if (!st.missed) miss(frame.reading.label);
        advance(st.missed && !plan.oneShot ? 1400 : 0);
      }
    },
    [currentTarget, plan, rules.limitMs, finish, record, advance, miss, bump],
  );
  useFrame(onFrame);

  // Timer display.
  useEffect(() => {
    const t = setInterval(bump, 200);
    return () => clearInterval(t);
  }, [bump]);

  const hint = useCallback(() => {
    live.current.hinted = true;
    setShowRef(true);
  }, []);
  const skip = useCallback(() => {
    if (live.current.advancing) return;
    miss(null);
    advance(0);
  }, [miss, advance]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, textarea, select")) return;
      if (e.key === "Escape") setPaused((p) => !p);
      else if (e.key.toLowerCase() === "h" && rules.reference === "hint") hint();
      else if (e.key.toLowerCase() === "n") skip();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hint, skip, rules.reference]);

  if (!challenge || !target) return null;
  const info = signInfo(target)!;
  const reading = snapshot.reading;
  const pose = refs?.references[target]?.image ?? null;
  const missedPose = s.missedAs ? (refs?.references[s.missedAs]?.image ?? null) : null;
  const doneCount = s.results.length;
  const correctCount = s.results.filter((r) => r.correct).length;
  const limit = plan.durationMs ?? rules.limitMs;
  const spent = plan.durationMs ? s.sessionMs : s.targetMs;
  const left = limit ? Math.max(0, limit - spent) : null;
  const running = snapshot.status === "running";

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
      <div className="min-w-0">
        <div className="flex items-center justify-between gap-3">
          <Button variant="ghost" size="sm" onClick={onExit}>
            <ArrowLeft size={15} /> Sessions
          </Button>
          <p className="text-sm text-muted">
            {MODES.find((m) => m.id === plan.mode)?.title} <span className="text-faint">/ {plan.difficulty}</span>
          </p>
        </div>
        <CameraStage engine={engine} snapshot={snapshot} accentRef={accent} className="mt-3 aspect-[4/5] w-full sm:aspect-[4/3]" startLabel="Start camera to begin">
          <div className="absolute bottom-3 right-3 z-10 rounded-full bg-ink-0/60 p-1 backdrop-blur-md">
            <Dial reading={reading} hold={paused ? 0 : hold} size={104} tone={reading.label === target ? "ok" : undefined} />
          </div>
          {paused && <div className="glass absolute left-3 top-3 z-10 rounded-full px-3 py-1.5 text-xs text-amber">Paused. Press Esc or Resume.</div>}
        </CameraStage>
      </div>

      <section className="flex min-w-0 flex-col gap-4 lg:pt-12" aria-label="Challenge">
        <div className="surface relative overflow-hidden p-6">
          {limit && (
            <div className="absolute inset-x-0 top-0 h-1 bg-line" aria-hidden="true">
              <div className={cn("h-full transition-[width] duration-200 ease-linear", left! < 2000 ? "bg-coral" : "bg-cyan")} style={{ width: `${(left! / limit) * 100}%` }} />
            </div>
          )}
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm text-muted">{challenge.word ? "Spell the word" : "Sign the letter"}</p>
              {challenge.word && (
                <p className="mt-2 flex gap-1 font-display text-2xl tracking-wider" aria-label={`Word ${challenge.word}, letter ${s.li + 1} of ${challenge.word.length}`}>
                  {challenge.word.split("").map((ch, i) => (
                    <span key={i} className={cn(i < s.li ? "text-emerald" : i === s.li ? "text-text underline decoration-cyan decoration-2 underline-offset-8" : "text-faint")}>
                      {ch}
                    </span>
                  ))}
                </p>
              )}
            </div>
            <div className="text-right text-sm">
              {left !== null && (
                <p className={cn("num flex items-center justify-end gap-1.5", left < 2000 ? "text-coral" : "text-muted")}>
                  <Timer size={14} /> {(left / 1000).toFixed(plan.durationMs ? 0 : 1)} s
                </p>
              )}
              {!plan.durationMs && (
                <p className="num mt-1 text-faint">
                  {s.ci + 1} / {plan.challenges.length}
                </p>
              )}
            </div>
          </div>

          <div className="mt-2 flex items-center gap-6">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.p
                key={`${s.ci}-${s.li}`}
                initial={{ opacity: 0, y: 24, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -24, scale: 1.05 }}
                transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                className={cn("font-display text-[7rem] font-medium leading-none sm:text-[9rem]", s.missed ? "text-amber" : "text-text")}
                aria-live="polite"
              >
                {info.glyph}
              </motion.p>
            </AnimatePresence>
            <div className="min-h-32 flex-1">
              {showRef && pose ? (
                <HandFigure pose={pose} className="mx-auto w-full max-w-40" title={`Reference shape for ${info.name}`} />
              ) : (
                <p className="text-sm text-faint">{rules.reference === "hidden" ? "No reference at this level. Trust your hands." : "Stuck? Show the reference shape."}</p>
              )}
            </div>
          </div>
          <p className="mt-3 text-sm text-muted">{info.shape}</p>
          {info.motion && <p className="mt-2 text-xs text-amber">{info.name} is traced in the air. The model only sees still frames, so hold the final hand shape.</p>}

          <AnimatePresence>
            {pop && (
              <motion.span
                key={pop.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: -10 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.5 }}
                onAnimationComplete={() => setTimeout(() => setPop(null), 300)}
                className="num absolute right-6 top-16 font-display text-xl text-emerald"
                aria-hidden="true"
              >
                +{pop.xp} XP
              </motion.span>
            )}
          </AnimatePresence>
        </div>

        <AnimatePresence>
          {s.missed && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
              role="status"
            >
              <div className="surface flex gap-4 border-amber/30 p-5">
                {missedPose && <HandFigure pose={missedPose} compact className="w-20 shrink-0 opacity-70" title={`What was recognised: ${s.missedAs}`} />}
                <div>
                  <p className="text-sm text-amber">{missMessage(target, s.missedAs)}</p>
                  {s.missedAs && signInfo(s.missedAs) && <p className="mt-1.5 text-xs text-muted">{signInfo(s.missedAs)!.name}: {signInfo(s.missedAs)!.shape}</p>}
                  {!plan.oneShot && <p className="mt-1.5 text-xs text-faint">Keep going: sign {info.name} to move on.</p>}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <dl className="grid grid-cols-3 gap-3">
          <div className="surface px-4 py-3">
            <dt className="flex items-center gap-1.5 text-xs text-faint">
              <Target size={13} /> Correct
            </dt>
            <dd className="num mt-1 font-display text-2xl">
              {correctCount}
              <span className="text-base text-faint">/{doneCount}</span>
            </dd>
          </div>
          <div className="surface px-4 py-3">
            <dt className="flex items-center gap-1.5 text-xs text-faint">
              <Flame size={13} /> Streak
            </dt>
            <dd className={cn("num mt-1 font-display text-2xl", s.streak >= 5 && "text-amber")}>{s.streak}</dd>
          </div>
          <div className="surface px-4 py-3">
            <dt className="flex items-center gap-1.5 text-xs text-faint">
              <Sparkles size={13} /> XP
            </dt>
            <dd className="num mt-1 font-display text-2xl">{s.xp}</dd>
          </div>
        </dl>

        <div className="flex flex-wrap gap-2">
          {rules.reference === "hint" && !showRef && (
            <Button size="sm" onClick={hint} title="H">
              <Eye size={15} /> Show reference
            </Button>
          )}
          <Button size="sm" onClick={skip} disabled={!running} title="N">
            <SkipForward size={15} /> Skip
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setPaused((p) => !p)}>
            {paused ? <Play size={15} /> : <Pause size={15} />} {paused ? "Resume" : "Pause"}
          </Button>
          <Button size="sm" variant="ghost" className="ml-auto" onClick={finish} disabled={!doneCount}>
            <Square size={14} /> End session
          </Button>
        </div>
        <p className="text-xs text-faint">
          Shortcuts: {rules.reference === "hint" ? "H shows the reference, " : ""}N skips, Esc pauses.
        </p>
      </section>
    </div>
  );
}

// ---------------------------------------------------------------- summary

interface Summary {
  plan: Plan;
  results: Result[];
  xp: number;
  bestStreak: number;
  previousBest: number;
  level: { before: number; after: number };
}

function SummaryView({ summary, onAgain, onDrill, onExit }: { summary: Summary; onAgain: () => void; onDrill: (ids: string[]) => void; onExit: () => void }) {
  const { results, xp, bestStreak, previousBest, plan } = summary;
  const correct = results.filter((r) => r.correct).length;
  const accuracy = results.length ? correct / results.length : 0;
  const missed = [...new Set(results.filter((r) => !r.correct).map((r) => r.target))];
  const times = results.filter((r) => r.correct).map((r) => r.ms);
  const avg = times.length ? times.reduce((a, b) => a + b, 0) / times.length : null;
  const newBest = correct > previousBest && previousBest > 0;
  const { data: refs } = useReferences();

  return (
    <div className="mx-auto max-w-3xl">
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }} className="surface relative overflow-hidden p-8">
        <div className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-violet/20 blur-3xl" aria-hidden="true" />
        <p className="text-sm text-muted">Session complete</p>
        <h1 className="mt-2 font-display text-4xl font-medium tracking-tight">{accuracy >= 0.9 ? "Beautifully signed." : accuracy >= 0.6 ? "Solid progress." : "Every attempt teaches your hands."}</h1>
        {newBest && (
          <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-amber/15 px-3 py-1 text-sm text-amber">
            <Trophy size={14} /> New personal best for this session type
          </p>
        )}
        {summary.level.after > summary.level.before && <p className="mt-3 text-sm text-emerald">You reached level {summary.level.after}.</p>}

        <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
          {[
            ["Correct", `${correct}/${results.length}`],
            ["Accuracy", `${Math.round(accuracy * 100)}%`],
            ["Avg. time", avg ? `${(avg / 1000).toFixed(1)} s` : "–"],
            ["Best streak", String(bestStreak)],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="text-xs text-faint">{k}</dt>
              <dd className="num mt-1 font-display text-3xl">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="num mt-6 text-sm text-violet-soft">+{xp} XP</p>
      </motion.div>

      {missed.length > 0 && (
        <div className="surface mt-4 p-6">
          <h2 className="font-medium">Letters to revisit</h2>
          <p className="mt-1 text-sm text-muted">Each one links to its reference shape and common mistakes.</p>
          <ul className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-6">
            {missed.map((id) => (
              <li key={id}>
                <Link href={`/alphabet/${signSlug(id)}`} className="block rounded-xl border border-line p-2 text-center transition-colors hover:border-violet/60">
                  <HandFigure pose={refs?.references[id]?.image ?? null} compact animate={false} className="w-full" />
                  <span className="font-display text-lg">{id}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-5 flex flex-wrap gap-2">
        <Button variant="primary" onClick={onAgain}>
          <RotateCcw size={15} /> {plan.mode === "daily" ? "Practise again" : "Same again"}
        </Button>
        {missed.length > 0 && (
          <Button onClick={() => onDrill(missed)}>
            <Target size={15} /> Drill missed letters
          </Button>
        )}
        <Button variant="ghost" onClick={onExit}>
          All sessions
        </Button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- page

export function PracticeStudio() {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [run, setRun] = useState(0);
  const [summary, setSummary] = useState<Summary | null>(null);

  const onFinish = useCallback(
    async (st: Live, startedAt: number) => {
      if (!plan) return;
      const mode = `${plan.mode}:${plan.difficulty}`;
      const before = await db.sessions.toArray();
      const previousBest = Math.max(0, ...before.filter((s) => s.mode === mode).map((s) => s.correct));
      const xpBefore = totalXp(before);
      const correct = st.results.filter((r) => r.correct).length;
      if (st.results.length) {
        await db.sessions.add({ start: startedAt, end: Date.now(), day: today(), mode, correct, attempts: st.results.length, xp: st.xp, bestStreak: st.bestStreak });
      }
      const freshUnlocks = await checkAchievements(today());
      freshUnlocks.forEach((a) => toast.success(`Achievement unlocked: ${a.title}`, { description: a.description }));
      play(freshUnlocks.length ? "achievement" : "complete");
      setSummary({
        plan,
        results: st.results,
        xp: st.xp,
        bestStreak: st.bestStreak,
        previousBest,
        level: { before: levelFor(xpBefore).level, after: levelFor(xpBefore + st.xp).level },
      });
    },
    [plan],
  );

  const restart = (p: Plan) => {
    setSummary(null);
    setPlan(p);
    setRun((n) => n + 1);
  };

  if (summary)
    return (
      <SummaryView
        summary={summary}
        onAgain={() => restart(makePlan(summary.plan.mode, summary.plan.difficulty, { day: today(), custom: [...new Set(summary.plan.challenges.flatMap((c) => c.targets))] }))}
        onDrill={(ids) => restart(makePlan("custom", summary.plan.difficulty, { custom: ids }))}
        onExit={() => {
          setSummary(null);
          setPlan(null);
        }}
      />
    );
  if (plan) return <Session key={run} plan={plan} onExit={() => setPlan(null)} onFinish={onFinish} />;
  return <Setup onStart={(p) => restart(p)} />;
}
