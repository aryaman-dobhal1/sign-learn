"use client";

import { liveQuery } from "dexie";
import { useEffect, useState } from "react";
import { type Attempt, db, type Session, type SpelledWord, type Unlock } from "@/features/learning-analytics/db";

export interface History {
  attempts: Attempt[];
  sessions: Session[];
  unlocks: Unlock[];
  words: SpelledWord[];
}

/** The whole local learning history, kept live as it changes. */
export function useHistory() {
  const [data, setData] = useState<History | null>(null);
  useEffect(() => {
    const sub = liveQuery(async () => {
      const [attempts, sessions, unlocks, words] = await Promise.all([db.attempts.toArray(), db.sessions.toArray(), db.unlocks.toArray(), db.words.toArray()]);
      return { attempts, sessions, unlocks, words };
    }).subscribe({ next: setData, error: () => setData({ attempts: [], sessions: [], unlocks: [], words: [] }) });
    return () => sub.unsubscribe();
  }, []);
  return data;
}
