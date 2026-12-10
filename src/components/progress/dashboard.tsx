"use client";

import { Award, Camera, Flame, Grid3x3, Keyboard, Lock, Sparkles, Target } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { HandFigure } from "@/components/hand-visualization/hand-figure";
import { useReferences } from "@/components/hand-visualization/references";
import { ButtonLink } from "@/components/ui/button";
import { ACHIEVEMENTS } from "@/features/achievements/achievements";
import { today } from "@/features/learning-analytics/db";
import { activity, dayStreak, isLearned, letterStats, levelFor, recommend, totalXp } from "@/features/learning-analytics/stats";
import { LETTER_IDS, signSlug } from "@/features/model-inference/labels";
import { useHistory } from "@/hooks/use-history";
import { ActivityChart } from "./charts";

const TOOLS = [
  { href: "/live", title: "Live recognition", text: "See what the model reads, frame by frame.", icon: Camera },
  { href: "/spell", title: "Spell", text: "Fingerspell words into text.", icon: Keyboard },
  { href: "/practice", title: "Practice", text: "Guided sessions with scoring.", icon: Target },
  { href: "/alphabet", title: "Alphabet", text: "Every hand shape, in 3D.", icon: Grid3x3 },
];

export function Dashboard() {
  const history = useHistory();
  const { data: refs } = useReferences();

  const d = useMemo(() => {
    if (!history) return null;
    const key = today();
    const stats = letterStats(history.attempts, LETTER_IDS);
    const xp = totalXp(history.sessions);
    return {
      stats,
      xp,
      level: levelFor(xp),
      streak: dayStreak([...new Set(history.attempts.map((a) => a.day))], key),
      learned: Object.values(stats).filter(isLearned).length,
      rec: recommend(stats, 5),
      days: activity(history.attempts, key, 14),
      dailyDone: history.sessions.some((s) => s.day === key && s.mode.startsWith("daily:")),
      unlocked: new Map(history.unlocks.map((u) => [u.id, u.at])),
      fresh: history.attempts.length === 0,
    };
  }, [history]);

  if (!d) return <div className="h-96 animate-pulse rounded-3xl bg-ink-1/60" aria-label="Loading your progress" />;

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">{d.fresh ? "Welcome to SIGN-LEARN" : "Welcome back"}</h1>
          <p className="mt-2 max-w-xl text-muted">
            {d.fresh ? "Start with a few distinct letters, then build up to the whole alphabet. Everything you do is saved on this device only." : `You've learned ${d.learned} of 26 letters.`}
          </p>
        </div>
        <dl className="flex gap-6">
          <div>
            <dt className="flex items-center gap-1.5 text-xs text-faint">
              <Flame size={13} /> Day streak
            </dt>
            <dd className="num font-display text-3xl">{d.streak}</dd>
          </div>
          <div className="min-w-40">
            <dt className="flex items-center gap-1.5 text-xs text-faint">
              <Sparkles size={13} /> Level {d.level.level}
            </dt>
            <dd className="num font-display text-3xl">
              {d.xp} <span className="text-base text-faint">XP</span>
            </dd>
            <div className="mt-1.5 h-1 rounded-full bg-ink-3" role="progressbar" aria-label={`Level ${d.level.level} progress`} aria-valuenow={Math.round(d.level.progress * 100)} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full bg-gradient-to-r from-violet to-cyan" style={{ width: `${d.level.progress * 100}%` }} />
            </div>
            <p className="num mt-1 text-[11px] text-faint">{d.level.toNext} XP to level {d.level.level + 1}</p>
          </div>
        </dl>
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section className="surface relative overflow-hidden p-6">
          <div className="pointer-events-none absolute -right-16 -top-20 size-64 rounded-full bg-violet/20 blur-3xl" aria-hidden="true" />
          <p className="text-sm text-muted">{d.dailyDone ? "Daily challenge complete" : "Today's challenge"}</p>
          <h2 className="mt-1 font-display text-2xl font-medium">{d.dailyDone ? "Done for today. Come back tomorrow." : "Ten signs, chosen for today"}</h2>
          <p className="mt-2 max-w-md text-sm text-muted">{d.dailyDone ? "Your streak is safe. Extra practice still earns XP." : "The set changes every day and leans towards letters you find hard."}</p>
          <ButtonLink href="/practice" variant={d.dailyDone ? "secondary" : "primary"} className="mt-5">
            {d.dailyDone ? "Practise more" : "Start the daily challenge"}
          </ButtonLink>
        </section>

        <section className="surface p-6">
          <h2 className="font-medium">Practise next</h2>
          <p className="mt-1 text-sm text-muted">{d.rec.reason}</p>
          <ul className="mt-4 grid grid-cols-5 gap-2">
            {d.rec.ids.map((id) => (
              <li key={id}>
                <Link href={`/alphabet/${signSlug(id)}`} className="flex flex-col items-center rounded-xl border border-line p-1.5 hover:border-violet/60">
                  <HandFigure pose={refs?.references[id]?.image ?? null} compact animate={false} className="w-full" />
                  <span className="font-display">{id}</span>
                </Link>
              </li>
            ))}
          </ul>
          <ButtonLink href={`/practice?letters=${d.rec.ids.join(",")}`} size="sm" className="mt-4">
            <Target size={14} /> Drill these
          </ButtonLink>
        </section>
      </div>

      <nav aria-label="Tools" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {TOOLS.map(({ href, title, text, icon: Icon }) => (
          <Link key={href} href={href} className="group surface flex flex-col gap-3 p-5 transition-colors hover:border-violet/50">
            <Icon size={20} className="text-cyan" />
            <div>
              <p className="font-medium">{title}</p>
              <p className="mt-0.5 text-sm text-muted">{text}</p>
            </div>
          </Link>
        ))}
      </nav>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section className="surface p-6">
          <div className="flex items-baseline justify-between">
            <h2 className="font-medium">Last 14 days</h2>
            <Link href="/progress" className="text-sm text-muted hover:text-text">
              All progress
            </Link>
          </div>
          <div className="mt-4">
            {d.days.some((x) => x.attempts) ? <ActivityChart days={d.days} /> : <p className="py-10 text-center text-sm text-muted">Your practice shows up here once you finish a session.</p>}
          </div>
        </section>

        <section className="surface p-6">
          <h2 className="font-medium">Achievements</h2>
          <ul className="mt-4 grid grid-cols-2 gap-2">
            {ACHIEVEMENTS.map((a) => {
              const got = d.unlocked.has(a.id);
              return (
                <li key={a.id} title={a.description} className={got ? "flex items-center gap-2.5 rounded-xl border border-amber/30 bg-amber/10 p-2.5" : "flex items-center gap-2.5 rounded-xl border border-line p-2.5 opacity-60"}>
                  {got ? <Award size={18} className="shrink-0 text-amber" /> : <Lock size={16} className="shrink-0 text-faint" />}
                  <span className="text-sm leading-tight">
                    {a.title}
                    <span className="sr-only">{got ? " (unlocked)" : ` (locked: ${a.description})`}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}
