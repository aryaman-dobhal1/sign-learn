"use client";

import { Award, Download, Lock, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/controls";
import { ACHIEVEMENTS } from "@/features/achievements/achievements";
import { attemptsToCsv, clearAll, exportData, today } from "@/features/learning-analytics/db";
import { activity, dayStreak, isLearned, letterStats, levelFor, needsWork, totalXp } from "@/features/learning-analytics/stats";
import { LETTER_IDS, signSlug } from "@/features/model-inference/labels";
import { MODES } from "@/features/practice/plan";
import { useHistory } from "@/hooks/use-history";
import { cn } from "@/lib/cn";
import { AccuracyGrid, ActivityChart } from "./charts";

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

type SortKey = "letter" | "attempts" | "accuracy" | "time";

export function ProgressView() {
  const history = useHistory();
  const [confirm, setConfirm] = useState(false);
  const [sort, setSort] = useState<SortKey>("letter");

  const d = useMemo(() => {
    if (!history) return null;
    const key = today();
    const stats = letterStats(history.attempts, LETTER_IDS);
    const xp = totalXp(history.sessions);
    const correct = history.attempts.filter((a) => a.correct).length;
    return {
      stats,
      xp,
      level: levelFor(xp),
      days: activity(history.attempts, key, 30),
      streak: dayStreak([...new Set(history.attempts.map((a) => a.day))], key),
      practiceDays: new Set(history.attempts.map((a) => a.day)).size,
      accuracy: history.attempts.length ? correct / history.attempts.length : null,
      learned: Object.values(stats).filter(isLearned).length,
      weak: Object.values(stats).filter(needsWork),
      sessions: [...history.sessions].sort((a, b) => b.start - a.start).slice(0, 12),
      unlocked: new Map(history.unlocks.map((u) => [u.id, u.at])),
      words: history.words.length,
    };
  }, [history]);

  const rows = useMemo(() => {
    if (!d) return [];
    const list = Object.values(d.stats).filter((s) => s.attempts > 0);
    const by: Record<SortKey, (a: (typeof list)[0], b: (typeof list)[0]) => number> = {
      letter: (a, b) => a.id.localeCompare(b.id),
      attempts: (a, b) => b.attempts - a.attempts,
      accuracy: (a, b) => a.accuracy - b.accuracy,
      time: (a, b) => (b.medianMs ?? 0) - (a.medianMs ?? 0),
    };
    return list.sort(by[sort]);
  }, [d, sort]);

  if (!d || !history) return <div className="h-96 animate-pulse rounded-3xl bg-ink-1/60" aria-label="Loading your progress" />;

  const exportJson = async () => {
    download(`sign-learn-progress-${today()}.json`, JSON.stringify(await exportData(), null, 2), "application/json");
    toast.success("Progress exported as JSON");
  };
  const exportCsv = () => {
    download(`sign-learn-attempts-${today()}.csv`, attemptsToCsv(history.attempts), "text/csv");
    toast.success("Attempts exported as CSV");
  };
  const reset = async () => {
    await clearAll();
    setConfirm(false);
    toast.success("Progress deleted from this device");
  };

  const modeName = (m: string) => {
    const [id, diff] = m.split(":");
    return `${MODES.find((x) => x.id === id)?.title ?? id}${diff && id !== "beginner" ? `, ${diff}` : ""}`;
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-3xl font-medium tracking-tight">Progress</h1>
          <p className="mt-1.5 max-w-xl text-muted">Built from your practice results: which letter was asked, what was recognised, and whether it matched. Stored in this browser only.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={exportJson} disabled={!history.attempts.length && !history.words.length}>
            <Download size={15} /> Export JSON
          </Button>
          <Button size="sm" onClick={exportCsv} disabled={!history.attempts.length}>
            <Download size={15} /> Export CSV
          </Button>
          <Button size="sm" variant="danger" onClick={() => setConfirm(true)}>
            <Trash2 size={15} /> Delete progress
          </Button>
        </div>
      </header>

      <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {[
          ["Letters learned", `${d.learned}/26`],
          ["Accuracy", d.accuracy === null ? "–" : `${Math.round(d.accuracy * 100)}%`],
          ["Signs practised", String(history.attempts.length)],
          ["Day streak", String(d.streak)],
          ["Level", `${d.level.level}`],
          ["Words spelled", String(d.words)],
        ].map(([k, v]) => (
          <div key={k} className="surface px-4 py-3.5">
            <dt className="text-xs text-faint">{k}</dt>
            <dd className="num mt-1 font-display text-2xl">{v}</dd>
          </div>
        ))}
      </dl>

      <section className="surface p-6">
        <h2 className="font-medium">Last 30 days</h2>
        <p className="mt-1 text-sm text-muted">{d.practiceDays ? `You've practised on ${d.practiceDays} ${d.practiceDays === 1 ? "day" : "days"}.` : "No practice yet."}</p>
        <div className="mt-5">
          <ActivityChart days={d.days} height={180} />
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="surface p-6">
          <h2 className="font-medium">Accuracy by letter</h2>
          <p className="mt-1 text-sm text-muted">
            {d.weak.length ? `Needs work: ${d.weak.map((s) => s.id).join(", ")}. A letter needs work below 60% after three tries.` : "A letter counts as learned after 3 correct signs at 75% accuracy or better."}
          </p>
          <div className="mt-5">
            <AccuracyGrid stats={d.stats} ids={LETTER_IDS} />
          </div>
        </section>

        <section className="surface p-6">
          <h2 className="font-medium">Achievements</h2>
          <ul className="mt-4 space-y-2">
            {ACHIEVEMENTS.map((a) => {
              const at = d.unlocked.get(a.id);
              return (
                <li key={a.id} className={cn("flex items-center gap-3 rounded-xl border p-3", at ? "border-amber/30 bg-amber/[0.07]" : "border-line")}>
                  {at ? <Award size={20} className="shrink-0 text-amber" /> : <Lock size={17} className="shrink-0 text-faint" />}
                  <div className="min-w-0 flex-1">
                    <p className={cn("text-sm font-medium", !at && "text-muted")}>{a.title}</p>
                    <p className="text-xs text-faint">{a.description}</p>
                  </div>
                  {at && <span className="num shrink-0 text-xs text-faint">{new Date(at).toLocaleDateString()}</span>}
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section className="surface overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 p-6 pb-3">
            <h2 className="font-medium">Letter details</h2>
            <label className="flex items-center gap-2 text-sm text-muted">
              Sort by
              <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="h-8 rounded-full border border-line bg-ink-1 px-3 text-sm text-text">
                <option value="letter">Letter</option>
                <option value="accuracy">Lowest accuracy</option>
                <option value="attempts">Most attempts</option>
                <option value="time">Slowest</option>
              </select>
            </label>
          </div>
          {rows.length ? (
            <div className="max-h-96 overflow-y-auto">
              <table className="w-full text-sm">
                <caption className="sr-only">Results by letter</caption>
                <thead className="sticky top-0 bg-ink-1 text-left text-xs text-faint">
                  <tr>
                    <th className="px-6 py-2 font-normal">Letter</th>
                    <th className="px-3 py-2 text-right font-normal">Attempts</th>
                    <th className="px-3 py-2 text-right font-normal">Correct</th>
                    <th className="px-3 py-2 text-right font-normal">Accuracy</th>
                    <th className="px-6 py-2 text-right font-normal">Median time</th>
                  </tr>
                </thead>
                <tbody className="num">
                  {rows.map((s) => (
                    <tr key={s.id} className="border-t border-line">
                      <td className="px-6 py-2">
                        <Link href={`/alphabet/${signSlug(s.id)}`} className="font-display hover:text-cyan">
                          {s.id}
                        </Link>
                      </td>
                      <td className="px-3 py-2 text-right">{s.attempts}</td>
                      <td className="px-3 py-2 text-right">{s.correct}</td>
                      <td className={cn("px-3 py-2 text-right", isLearned(s) ? "text-emerald" : needsWork(s) ? "text-coral" : "")}>{Math.round(s.accuracy * 100)}%</td>
                      <td className="px-6 py-2 text-right">{s.medianMs ? `${(s.medianMs / 1000).toFixed(1)} s` : "–"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="px-6 pb-6 text-sm text-muted">No letters practised yet.</p>
          )}
        </section>

        <section className="surface p-6">
          <h2 className="font-medium">Recent sessions</h2>
          {d.sessions.length ? (
            <ul className="mt-3 divide-y divide-line">
              {d.sessions.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <div>
                    <p>{modeName(s.mode)}</p>
                    <p className="text-xs text-faint">{new Date(s.start).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</p>
                  </div>
                  <div className="num text-right">
                    <p>
                      {s.correct}/{s.attempts}
                    </p>
                    <p className="text-xs text-violet-soft">+{s.xp} XP</p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-muted">
              Finished practice sessions appear here.{" "}
              <Link href="/practice" className="text-cyan hover:underline">
                Start one
              </Link>
              .
            </p>
          )}
        </section>
      </div>

      <Modal open={confirm} onOpenChange={setConfirm} title="Delete all progress?" description="This removes every practice result, session, achievement and spelled word from this browser. It can't be undone. Export first if you want a copy.">
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirm(false)}>
            Keep progress
          </Button>
          <Button variant="danger" onClick={reset}>
            <Trash2 size={15} /> Delete progress
          </Button>
        </div>
      </Modal>
    </div>
  );
}
