"use client";

// Local learning history (IndexedDB via Dexie). It stores outcomes only:
// which sign was asked, what was recognised, whether it was right. Never
// images, video or hand landmarks.

import Dexie, { type Table } from "dexie";

export interface Attempt {
  id?: number;
  at: number; // epoch ms
  day: string; // local YYYY-MM-DD
  target: string;
  /** Last steady sign before the attempt ended (null if none). */
  recognised: string | null;
  correct: boolean;
  /** Time from showing the challenge to the correct sign being held (ms). */
  ms: number;
  hinted: boolean;
  mode: string;
}

export interface Session {
  id?: number;
  start: number;
  end: number;
  day: string;
  mode: string;
  correct: number;
  attempts: number;
  xp: number;
  bestStreak: number;
}

export interface Unlock {
  id: string;
  at: number;
}

export interface SpelledWord {
  id?: number;
  at: number;
  day: string;
  text: string;
  letters: number;
  ms: number;
}

class SignLearnDB extends Dexie {
  attempts!: Table<Attempt, number>;
  sessions!: Table<Session, number>;
  unlocks!: Table<Unlock, string>;
  words!: Table<SpelledWord, number>;

  constructor() {
    super("sign-learn");
    this.version(1).stores({
      attempts: "++id, at, day, target, correct, mode",
      sessions: "++id, start, day, mode",
      unlocks: "id, at",
      words: "++id, at, day",
    });
  }
}

export const db = new SignLearnDB();

export const today = (d = new Date()) => {
  const z = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
};

export async function exportData() {
  const [attempts, sessions, unlocks, words] = await Promise.all([db.attempts.toArray(), db.sessions.toArray(), db.unlocks.toArray(), db.words.toArray()]);
  return { exportedAt: new Date().toISOString(), app: "sign-learn", attempts, sessions, achievements: unlocks, words };
}

export function attemptsToCsv(attempts: Attempt[]) {
  const head = "time,day,mode,target,recognised,correct,ms,hinted";
  const rows = attempts.map((a) => [new Date(a.at).toISOString(), a.day, a.mode, a.target, a.recognised ?? "", a.correct, Math.round(a.ms), a.hinted].join(","));
  return [head, ...rows].join("\n");
}

export async function clearAll() {
  await Promise.all([db.attempts.clear(), db.sessions.clear(), db.unlocks.clear(), db.words.clear()]);
}
