"use client";

import { ArrowUpRight, Camera, Flame, Play, Target } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AchievementBadges } from "@/components/achievements/badges";
import { HandFigure } from "@/components/hand-visualization/hand-figure";
import { useReferences } from "@/components/hand-visualization/references";
import { ButtonLink } from "@/components/ui/button";
import { today } from "@/features/learning-analytics/db";
import { activity, dayStreak, isLearned, letterStats, levelFor, needsWork, recommend, totalXp } from "@/features/learning-analytics/stats";
import { LETTER_IDS, signSlug } from "@/features/model-inference/labels";
import { makePlan } from "@/features/practice/plan";
import { useHistory } from "@/hooks/use-history";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { cn } from "@/lib/cn";
import { useSettings } from "@/stores/settings";
import { ActivityChart } from "./charts";

/** Level number inside a ring that fills towards the next level. */
function LevelRing({ level, progress, xp, toNext }: { level: number; progress: number; xp: number; toNext: number }) {
  const r = 30;
  const c = 2 * Math.PI * r;
  return (
    <div className="flex items-center gap-4">
      <div className="relative size-[76px]" role="img" aria-label={`Level ${level}, ${Math.round(progress * 100)}% of the way to level ${level + 1}`}>
        <svg viewBox="0 0 76 76" className="absolute inset-0 -rotate-90" aria-hidden="true">
          <defs>
            <linearGradient id="lvl" x1="0" x2="1" y1="0" y2="1">
              <stop offset="0" stopColor="var(--violet)" />
              <stop offset="1" stopColor="var(--cyan)" />
            </linearGradient>
          </defs>
          <circle cx="38" cy="38" r={r} fill="none" stroke="var(--line-strong)" strokeWidth="4" />
          <circle cx="38" cy="38" r={r} fill="none" stroke="url(#lvl)" strokeWidth="4" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - progress)} style={{ transition: "stroke-dashoffset 1s var(--ease-out)" }} />
        </svg>
        <div className="absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="text-[10px] leading-none text-faint">Level</p>
            <p className="num font-display text-2xl font-medium leading-tight">{level}</p>
          </div>
        </div>
      </div>
      <div>
        <p className="num font-display text-2xl font-medium leading-none">
          {xp.toLocaleString()} <span className="text-sm text-faint">XP</span>
        </p>
        <p className="num mt-1.5 text-xs text-faint">{toNext} XP to level {level + 1}</p>
      </div>
    </div>
  );
}

/** Today's challenge letters, previewed by morphing through their real reference shapes. */
function DailyPreview({ ids }: { ids: string[] }) {
  const { data: refs } = useReferences();
  const reduced = useReducedMotion();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduced || ids.length < 2) return;
    const t = setInterval(() => setI((n) => (n + 1) % ids.length), 1400);
    return () => clearInterval(t);
  }, [reduced, ids.length]);
  const id = ids[i] ?? ids[0];
  return (
    <div className="flex shrink-0 flex-col items-center gap-3">
      <HandFigure pose={id ? (refs?.references[id]?.image ?? null) : null} className="size-32 sm:size-36" title={`Reference shape for ${id}`} />
      <ol className="flex gap-1" aria-label="Today's letters">
        {ids.map((l, n) => (
          <li key={`${l}-${n}`} className={cn("grid h-7 w-6 place-items-center rounded-md border font-display text-xs transition-colors duration-300", n === i ? "border-cyan/60 bg-cyan/10 text-ice" : "border-line text-muted")}>
            {l}
          </li>
        ))}
      </ol>
    </div>
  );
}

export function Dashboard() {
  const history = useHistory();
  const { data: refs } = useReferences();
  const difficulty = useSettings((s) => s.difficulty);

  const d = useMemo(() => {
    if (!history) return null;
    const key = today();
    const stats = letterStats(history.attempts, LETTER_IDS);
    const xp = totalXp(history.sessions);
    const weak = Object.values(stats)
      .filter(needsWork)
      .sort((a, b) => a.accuracy - b.accuracy)
      .map((s) => s.id);
    return {
      xp,
      level: levelFor(xp),
      streak: dayStreak([...new Set(history.attempts.map((a) => a.day))], key),
      learned: Object.values(stats).filter(isLearned).length,
      rec: recommend(stats, 5),
      days: activity(history.attempts, key, 14),
      daily: makePlan("daily", difficulty, { day: key, weak }).challenges.map((c) => c.targets[0]),
      dailyDone: history.sessions.some((s) => s.day === key && s.mode.startsWith("daily:")),
      unlocked: new Map(history.unlocks.map((u) => [u.id, u.at])),
      fresh: history.attempts.length === 0,
    };
  }, [history, difficulty]);

  if (!d) return <div className="h-[70vh] animate-pulse rounded-3xl bg-ink-1/60" aria-label="Loading your progress" />;

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-6 pb-2 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-3xl font-medium tracking-tight">{d.fresh ? "Welcome to SIGN-LEARN" : "Welcome back"}</h1>
          <p className="mt-2 max-w-xl text-muted">
            {d.fresh ? "Start with a few distinct letters, then build up to the whole alphabet. Everything you do is saved on this device only." : `You've learned ${d.learned} of 26 letters.`}
          </p>
        </div>
        <div className="flex items-center gap-8">
          <div>
            <p className="flex items-center gap-1.5 text-xs text-faint">
              <Flame size={13} className={d.streak ? "text-amber" : ""} /> Day streak
            </p>
            <p className="num font-display text-3xl font-medium">
              {d.streak} <span className="text-sm text-faint">{d.streak === 1 ? "day" : "days"}</span>
            </p>
          </div>
          <LevelRing level={d.level.level} progress={d.level.progress} xp={d.xp} toNext={d.level.toNext} />
        </div>
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <section className="surface-strong relative overflow-hidden p-6 sm:p-7">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-sm">
              <p className={cn("text-sm", d.dailyDone ? "text-emerald" : "text-lavender")}>{d.dailyDone ? "Daily challenge complete" : "Today's challenge"}</p>
              <h2 className="mt-1.5 font-display text-2xl font-medium tracking-tight">{d.dailyDone ? "Done for today." : "Ten signs, chosen for today."}</h2>
              <p className="mt-2 text-sm text-muted">{d.dailyDone ? "Your streak is safe. Come back tomorrow for a new set, or keep practising for XP." : "The set changes every day and leans towards the letters you find hardest."}</p>
              <ButtonLink href="/practice" variant={d.dailyDone ? "secondary" : "primary"} className="mt-5">
                <Play size={15} /> {d.dailyDone ? "Practise more" : "Start the challenge"}
              </ButtonLink>
            </div>
            <DailyPreview ids={d.daily} />
          </div>
        </section>

        <section className="surface flex flex-col p-6">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-medium">Practise next</h2>
            <Link href={`/practice?letters=${d.rec.ids.join(",")}`} className="inline-flex items-center gap-1 text-sm text-cyan hover:text-ice">
              Drill these <ArrowUpRight size={14} />
            </Link>
          </div>
          <p className="mt-1 text-sm text-muted">{d.rec.reason}</p>
          <ul className="mt-4 grid flex-1 grid-cols-5 gap-2">
            {d.rec.ids.map((id) => (
              <li key={id}>
                <Link href={`/alphabet/${signSlug(id)}`} className="spotlight flex h-full flex-col items-center justify-center rounded-xl border border-line p-1.5 pb-2">
                  <HandFigure pose={refs?.references[id]?.image ?? null} compact animate={false} className="w-full" />
                  <span className="font-display">{id}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <section className="surface p-6">
          <div className="flex items-baseline justify-between">
            <h2 className="font-medium">Last 14 days</h2>
            <Link href="/progress" className="inline-flex items-center gap-1 text-sm text-muted hover:text-text">
              All progress <ArrowUpRight size={14} />
            </Link>
          </div>
          <div className="mt-4">
            {d.days.some((x) => x.attempts) ? (
              <ActivityChart days={d.days} />
            ) : (
              <div className="flex flex-col items-center gap-3 py-12 text-center">
                <p className="text-sm text-muted">Your practice shows up here once you finish a session.</p>
                <div className="flex gap-2">
                  <ButtonLink href="/practice" size="sm" variant="primary">
                    <Target size={14} /> Start practising
                  </ButtonLink>
                  <ButtonLink href="/live" size="sm">
                    <Camera size={14} /> Try live recognition
                  </ButtonLink>
                </div>
              </div>
            )}
          </div>
        </section>

        <section className="surface p-6">
          <div className="flex items-baseline justify-between">
            <h2 className="font-medium">Achievements</h2>
            <span className="num text-sm text-faint">{d.unlocked.size} of 8</span>
          </div>
          <AchievementBadges unlocked={d.unlocked} className="mt-5" />
        </section>
      </div>
    </div>
  );
}
