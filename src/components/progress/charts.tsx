"use client";

import Link from "next/link";
import { useState } from "react";
import type { LetterStat } from "@/features/learning-analytics/stats";
import { signSlug } from "@/features/model-inference/labels";
import { cn } from "@/lib/cn";

interface Day {
  day: string;
  attempts: number;
  correct: number;
}

const fmtDay = (key: string, style: "short" | "long" = "short") =>
  new Date(key + "T12:00:00").toLocaleDateString(undefined, style === "short" ? { day: "numeric" } : { weekday: "short", month: "short", day: "numeric" });

/** Signs practised per day: one bar per day, correct signs in violet, misses stacked in a neutral. */
export function ActivityChart({ days, height = 160 }: { days: Day[]; height?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(4, ...days.map((d) => d.attempts));
  const ticks = [0, Math.ceil(max / 2), max];
  const W = 100 / days.length;
  const h = hover !== null ? days[hover] : null;

  return (
    <figure>
      <div className="mb-3 flex items-center gap-4 text-xs text-muted" aria-hidden="true">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-violet" /> Correct
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-[#4a4f78]" /> Missed
        </span>
      </div>
      <div className="relative flex gap-2" style={{ height }}>
        <div className="num flex w-6 flex-col-reverse justify-between text-right text-[11px] text-faint" aria-hidden="true">
          {ticks.map((t) => (
            <span key={t} className="-translate-y-1/2 first:translate-y-0 last:translate-y-1/2">
              {t}
            </span>
          ))}
        </div>
        <div className="relative flex-1" onMouseLeave={() => setHover(null)}>
          {ticks.map((t) => (
            <div key={t} className="absolute inset-x-0 border-t border-line" style={{ bottom: `${(t / max) * 100}%` }} aria-hidden="true" />
          ))}
          <svg className="absolute inset-0 h-full w-full overflow-visible" preserveAspectRatio="none" viewBox="0 0 100 100" aria-hidden="true">
            {days.map((d, i) => {
              const c = (d.correct / max) * 100;
              const m = ((d.attempts - d.correct) / max) * 100;
              const x = i * W + W * 0.18;
              const w = W * 0.64;
              return (
                <g key={d.day} opacity={hover === null || hover === i ? 1 : 0.45}>
                  {m > 0 && <rect x={x} width={w} y={100 - c - m} height={Math.max(0, m - (c > 0 ? 0.8 : 0))} fill="#4a4f78" rx="0.6" />}
                  {c > 0 && <rect x={x} width={w} y={100 - c} height={c} fill="var(--violet)" rx="0.6" />}
                </g>
              );
            })}
          </svg>
          {/* Hit targets wider than the bars. */}
          <div className="absolute inset-0 flex">
            {days.map((d, i) => (
              <div key={d.day} className="h-full flex-1" onMouseEnter={() => setHover(i)} />
            ))}
          </div>
          {h && hover !== null && (
            <div
              className="glass pointer-events-none absolute bottom-full z-10 mb-2 w-max -translate-x-1/2 rounded-lg px-3 py-2 text-xs"
              style={{ left: `${(hover + 0.5) * W}%` }}
            >
              <p className="text-muted">{fmtDay(h.day, "long")}</p>
              <p className="num mt-1">
                {h.attempts ? `${h.correct} of ${h.attempts} correct (${Math.round((h.correct / h.attempts) * 100)}%)` : "No practice"}
              </p>
            </div>
          )}
        </div>
      </div>
      <div className="ml-8 mt-2 flex text-[11px] text-faint" aria-hidden="true">
        {days.map((d, i) => (
          <span key={d.day} className="num flex-1 text-center">
            {i % Math.ceil(days.length / 10) === 0 || i === days.length - 1 ? fmtDay(d.day) : ""}
          </span>
        ))}
      </div>
      <table className="sr-only">
        <caption>Signs practised per day</caption>
        <thead>
          <tr>
            <th>Day</th>
            <th>Attempts</th>
            <th>Correct</th>
          </tr>
        </thead>
        <tbody>
          {days.map((d) => (
            <tr key={d.day}>
              <td>{fmtDay(d.day, "long")}</td>
              <td>{d.attempts}</td>
              <td>{d.correct}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/** One cell per letter, shaded by practice accuracy (one hue, light to strong). Untried letters are outlined. */
export function AccuracyGrid({ stats, ids }: { stats: Record<string, LetterStat>; ids: string[] }) {
  return (
    <div>
      <ul className="grid grid-cols-7 gap-1.5 sm:grid-cols-[repeat(13,minmax(0,1fr))]">
        {ids.map((id) => {
          const s = stats[id];
          const tried = s.attempts > 0;
          const pct = Math.round(s.accuracy * 100);
          return (
            <li key={id}>
              <Link
                href={`/alphabet/${signSlug(id)}`}
                title={tried ? `${id}: ${pct}% of ${s.attempts}` : `${id}: not practised yet`}
                className={cn("flex aspect-square flex-col items-center justify-center rounded-lg border text-center transition-transform hover:scale-105", tried ? "border-transparent" : "border-line border-dashed")}
                style={tried ? { backgroundColor: `color-mix(in oklab, var(--violet) ${15 + s.accuracy * 75}%, var(--ink-2))` } : undefined}
              >
                <span className={cn("font-display text-base leading-none", tried ? "text-text" : "text-faint")}>{id}</span>
                <span className="num mt-1 text-[10px] leading-none text-text/80">{tried ? `${pct}%` : ""}</span>
                <span className="sr-only">{tried ? `${pct}% accuracy over ${s.attempts} attempts` : "not practised yet"}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="mt-3 flex items-center gap-2 text-[11px] text-faint" aria-hidden="true">
        <span>0%</span>
        <span className="h-2 w-28 rounded-full" style={{ background: "linear-gradient(90deg, color-mix(in oklab, var(--violet) 15%, var(--ink-2)), var(--violet))" }} />
        <span>100% accuracy</span>
        <span className="ml-3 size-3 rounded border border-dashed border-line-strong" /> not tried
      </div>
    </div>
  );
}
