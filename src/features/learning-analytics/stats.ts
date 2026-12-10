// Learning statistics computed from practice outcomes (not model confidence).

import type { Attempt, Session } from "./db";

export interface LetterStat {
  id: string;
  attempts: number;
  correct: number;
  accuracy: number;
  /** Median time to a correct sign, ms. */
  medianMs: number | null;
  lastAt: number | null;
}

export const XP_PER_LETTER = 10;

export function letterStats(attempts: Attempt[], ids: string[]): Record<string, LetterStat> {
  const out: Record<string, LetterStat> = {};
  for (const id of ids) out[id] = { id, attempts: 0, correct: 0, accuracy: 0, medianMs: null, lastAt: null };
  const times: Record<string, number[]> = {};
  for (const a of attempts) {
    const s = out[a.target];
    if (!s) continue;
    s.attempts++;
    if (a.correct) {
      s.correct++;
      (times[a.target] ??= []).push(a.ms);
    }
    s.lastAt = Math.max(s.lastAt ?? 0, a.at);
  }
  for (const s of Object.values(out)) {
    s.accuracy = s.attempts ? s.correct / s.attempts : 0;
    const t = times[s.id]?.sort((a, b) => a - b);
    s.medianMs = t?.length ? t[Math.floor(t.length / 2)] : null;
  }
  return out;
}

/** A letter counts as learned after 3 correct signs with at least 75% accuracy. */
export const isLearned = (s: LetterStat) => s.correct >= 3 && s.accuracy >= 0.75;
export const needsWork = (s: LetterStat) => s.attempts >= 3 && s.accuracy < 0.6;

/** Consecutive days with practice, ending today or yesterday. */
export function dayStreak(days: string[], todayKey: string): number {
  const set = new Set(days);
  const d = new Date(todayKey + "T12:00:00");
  if (!set.has(todayKey)) d.setDate(d.getDate() - 1);
  let n = 0;
  for (;;) {
    const key = d.toISOString().slice(0, 10);
    if (!set.has(key)) break;
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

export function totalXp(sessions: Session[]) {
  return sessions.reduce((s, x) => s + x.xp, 0);
}

/** Level n needs 50·n² XP in total: quick early levels, slower later. */
export function levelFor(xp: number) {
  const level = Math.floor(Math.sqrt(xp / 50)) + 1;
  const floor = 50 * (level - 1) ** 2;
  const next = 50 * level ** 2;
  return { level, progress: (xp - floor) / (next - floor), toNext: next - xp };
}

/**
 * What to practise next: letters that need work first, then letters never
 * tried (in alphabet order), then the least recently practised.
 */
export function recommend(stats: Record<string, LetterStat>, count = 5): { ids: string[]; reason: string } {
  const all = Object.values(stats);
  const weak = all.filter(needsWork).sort((a, b) => a.accuracy - b.accuracy);
  if (weak.length) return { ids: weak.slice(0, count).map((s) => s.id), reason: "These are your least accurate letters." };
  const fresh = all.filter((s) => s.attempts === 0);
  if (fresh.length) return { ids: fresh.slice(0, count).map((s) => s.id), reason: "You haven't practised these yet." };
  const stale = [...all].sort((a, b) => (a.lastAt ?? 0) - (b.lastAt ?? 0));
  return { ids: stale.slice(0, count).map((s) => s.id), reason: "You practised these longest ago." };
}

/** Practice per day for the last n days (oldest first). */
export function activity(attempts: Attempt[], todayKey: string, n = 14) {
  const counts = new Map<string, { attempts: number; correct: number }>();
  for (const a of attempts) {
    const c = counts.get(a.day) ?? { attempts: 0, correct: 0 };
    c.attempts++;
    if (a.correct) c.correct++;
    counts.set(a.day, c);
  }
  const out = [];
  const d = new Date(todayKey + "T12:00:00");
  d.setDate(d.getDate() - (n - 1));
  for (let i = 0; i < n; i++) {
    const key = d.toISOString().slice(0, 10);
    out.push({ day: key, ...(counts.get(key) ?? { attempts: 0, correct: 0 }) });
    d.setDate(d.getDate() + 1);
  }
  return out;
}
