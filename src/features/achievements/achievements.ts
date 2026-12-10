"use client";

import { type Attempt, db, type Session, type SpelledWord } from "../learning-analytics/db";
import { dayStreak, isLearned, letterStats } from "../learning-analytics/stats";
import { LETTER_IDS } from "../model-inference/labels";

export interface Achievement {
  id: string;
  title: string;
  description: string;
  /** Checked after each practice event against the full local history. */
  test: (h: { attempts: Attempt[]; sessions: Session[]; words: SpelledWord[]; today: string }) => boolean;
}

export const ACHIEVEMENTS: Achievement[] = [
  { id: "first-sign", title: "First Sign", description: "Sign your first letter correctly.", test: ({ attempts }) => attempts.some((a) => a.correct) },
  { id: "first-word", title: "First Word", description: "Complete a word challenge, or spell a word in Spell mode.", test: ({ sessions, words }) => words.length > 0 || sessions.some((s) => s.mode.startsWith("words") && s.correct > 0) },
  {
    id: "explorer",
    title: "Alphabet Explorer",
    description: "Sign 13 different letters correctly.",
    test: ({ attempts }) => new Set(attempts.filter((a) => a.correct).map((a) => a.target)).size >= 13,
  },
  {
    id: "twenty-six",
    title: "Twenty-Six Letters",
    description: "Sign every letter from A to Z correctly at least once.",
    test: ({ attempts }) => new Set(attempts.filter((a) => a.correct).map((a) => a.target)).size >= 26,
  },
  {
    id: "perfect",
    title: "Perfect Practice",
    description: "Finish a session of 10 or more signs without a miss.",
    test: ({ sessions }) => sessions.some((s) => s.attempts >= 10 && s.correct === s.attempts),
  },
  {
    id: "speed",
    title: "Speed Fingerspeller",
    description: "Sign 10 letters correctly in under 2 seconds each.",
    test: ({ attempts }) => attempts.filter((a) => a.correct && !a.hinted && a.ms < 2000).length >= 10,
  },
  {
    id: "five-day",
    title: "Five-Day Streak",
    description: "Practise on five days in a row.",
    test: ({ attempts, today }) => dayStreak([...new Set(attempts.map((a) => a.day))], today) >= 5,
  },
  {
    id: "learned-all",
    title: "Fluent Hands",
    description: "Reach “learned” on all 26 letters (3 correct, 75% accuracy).",
    test: ({ attempts }) => Object.values(letterStats(attempts, LETTER_IDS)).every(isLearned),
  },
];

/** Unlock anything newly earned; returns the new achievements. */
export async function checkAchievements(today: string): Promise<Achievement[]> {
  const [attempts, sessions, words, unlocks] = await Promise.all([db.attempts.toArray(), db.sessions.toArray(), db.words.toArray(), db.unlocks.toArray()]);
  const have = new Set(unlocks.map((u) => u.id));
  const fresh = ACHIEVEMENTS.filter((a) => !have.has(a.id) && a.test({ attempts, sessions, words, today }));
  if (fresh.length) await db.unlocks.bulkPut(fresh.map((a) => ({ id: a.id, at: Date.now() })));
  return fresh;
}
