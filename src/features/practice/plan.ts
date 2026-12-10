// Practice sessions: which signs to ask for, in what order, and how hard.
//
// Difficulty only changes the challenge (time limits, whether the reference
// shape is visible, word length). It never changes how strict recognition is:
// that is the Sensitivity setting, which is the same in every mode.

import { LETTER_IDS, SIGN_BY_ID } from "../model-inference/labels";

export type Mode = "beginner" | "random" | "sequential" | "timed" | "accuracy" | "words" | "daily" | "custom";
export type Difficulty = "beginner" | "intermediate" | "advanced";

export interface ModeInfo {
  id: Mode;
  title: string;
  description: string;
}

export const MODES: ModeInfo[] = [
  { id: "beginner", title: "First letters", description: "Ten of the most distinct hand shapes, with the reference always in view." },
  { id: "daily", title: "Daily challenge", description: "Ten signs picked for today, weighted towards letters you find hard." },
  { id: "random", title: "Random", description: "Fifteen letters from the whole alphabet in random order." },
  { id: "sequential", title: "A to Z", description: "Every letter in order, from A to Z." },
  { id: "timed", title: "Sixty seconds", description: "Sign as many letters as you can in one minute." },
  { id: "accuracy", title: "Accuracy run", description: "Fifteen letters. The first sign you hold is your answer, with no retries." },
  { id: "words", title: "Words", description: "Fingerspell short words, one letter at a time." },
  { id: "custom", title: "Custom set", description: "Choose the exact letters you want to drill." },
];

export interface DifficultyRules {
  /** Time allowed per sign before it counts as missed (null: no limit). */
  limitMs: number | null;
  /** Reference shape: always on screen, behind a hint button, or hidden. */
  reference: "shown" | "hint" | "hidden";
  /** Word lengths for the words mode. */
  wordLength: [number, number];
}

export const DIFFICULTY: Record<Difficulty, DifficultyRules> = {
  beginner: { limitMs: null, reference: "shown", wordLength: [2, 3] },
  intermediate: { limitMs: 10_000, reference: "hint", wordLength: [3, 4] },
  advanced: { limitMs: 5_000, reference: "hidden", wordLength: [4, 6] },
};

/** Letters with distinct shapes, easiest to start with. */
export const FIRST_LETTERS = ["A", "B", "C", "L", "O", "V", "W", "Y", "I", "D"];

/** Common English words. J and Z are avoided: their motion is not recognised. */
export const WORDS = [
  "HI", "GO", "NO", "OK", "UP", "WE", "ME", "BE", "DO", "SO", "IT", "MY",
  "CAT", "DOG", "SUN", "HAT", "BED", "CUP", "RED", "YES", "BOY", "CAR", "MOM", "DAD", "EAT", "PLAY", "LOVE", "HELP",
  "BOOK", "HOME", "FISH", "BLUE", "MILK", "GOOD", "TREE", "STOP", "WORK", "SIGN", "HAND", "WORD", "SMILE",
  "HELLO", "THANK", "WATER", "HAPPY", "FRIEND", "SCHOOL", "FAMILY", "PLEASE", "LEARN", "WORLD", "COFFEE",
];

export interface Challenge {
  /** The signs to make, in order (one for letters, several for a word). */
  targets: string[];
  word?: string;
}

export interface Plan {
  mode: Mode;
  difficulty: Difficulty;
  challenges: Challenge[];
  /** Whole-session time limit (timed mode). */
  durationMs: number | null;
  /** In accuracy mode a wrong sign ends the challenge at once. */
  oneShot: boolean;
}

/** mulberry32: small, seedable, good enough for shuffling. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function shuffle<T>(items: T[], rand: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Random picks without the same letter twice in a row (unless there is only one). */
function draw(pool: string[], n: number, rand: () => number): string[] {
  const out: string[] = [];
  if (pool.length < 2) return pool.length ? Array(n).fill(pool[0]) : [];
  while (out.length < n) {
    for (const id of shuffle(pool, rand)) {
      if (out.length === n) break;
      if (id !== out[out.length - 1]) out.push(id);
    }
  }
  return out;
}

const letters = (ids: string[]) => ids.map((id) => ({ targets: [id] }));

/** Signs that suit a difficulty: motion letters and the hardest shapes wait. */
export function poolFor(difficulty: Difficulty) {
  if (difficulty === "advanced") return LETTER_IDS;
  const max = difficulty === "beginner" ? 2 : 3;
  return LETTER_IDS.filter((id) => SIGN_BY_ID[id].difficulty <= max && (difficulty !== "beginner" || !SIGN_BY_ID[id].motion));
}

export interface PlanOptions {
  seed?: number;
  /** For custom mode. */
  custom?: string[];
  /** Weak letters, most in need first (daily mode leans towards these). */
  weak?: string[];
  /** Today's date key, which fixes the daily challenge. */
  day?: string;
}

export function makePlan(mode: Mode, difficulty: Difficulty, opts: PlanOptions = {}): Plan {
  const rand = rng(opts.seed ?? Date.now());
  const pool = poolFor(difficulty);
  const base = { mode, difficulty, durationMs: null, oneShot: false };
  switch (mode) {
    case "beginner":
      return { ...base, difficulty: "beginner", challenges: letters(shuffle(FIRST_LETTERS, rand)) };
    case "sequential":
      return { ...base, challenges: letters(LETTER_IDS) };
    case "random":
      return { ...base, challenges: letters(draw(pool, 15, rand)) };
    case "accuracy":
      return { ...base, oneShot: true, challenges: letters(draw(pool, 15, rand)) };
    case "timed":
      // Enough letters that nobody runs out in a minute.
      return { ...base, durationMs: 60_000, challenges: letters(draw(pool, 120, rand)) };
    case "custom": {
      const ids = (opts.custom ?? []).filter((id) => SIGN_BY_ID[id]);
      if (!ids.length) return { ...base, challenges: [] };
      return { ...base, challenges: letters(draw(ids, Math.max(10, ids.length * 2), rand)) };
    }
    case "words": {
      const [min, max] = DIFFICULTY[difficulty].wordLength;
      const words = shuffle(
        WORDS.filter((w) => w.length >= min && w.length <= max),
        rand,
      ).slice(0, 6);
      return { ...base, challenges: words.map((w) => ({ word: w, targets: w.split("") })) };
    }
    case "daily": {
      const day = rng(hashString(`daily:${opts.day ?? ""}`));
      const weak = (opts.weak ?? []).filter((id) => pool.includes(id)).slice(0, 4);
      const rest = draw(
        pool.filter((id) => !weak.includes(id)),
        10 - weak.length,
        day,
      );
      return { ...base, challenges: letters(shuffle([...weak, ...rest], day)) };
    }
  }
}

/** XP for one correct sign: base, plus a bonus without a hint, plus streak. */
export function xpFor({ hinted, streak }: { hinted: boolean; streak: number }) {
  return 10 + (hinted ? 0 : 5) + Math.min(10, Math.floor(streak / 5) * 2);
}

/** Encouraging words for a miss. Never blames the learner. */
export function missMessage(target: string, recognised: string | null) {
  if (!recognised) return `Not quite yet. Compare your hand with the ${target} shape and try again.`;
  const look = SIGN_BY_ID[target]?.lookAlikes.includes(recognised);
  if (look) return `That read as ${recognised}, which looks a lot like ${target}. Check the difference below.`;
  return `That read as ${recognised}. Compare with the ${target} shape and try again.`;
}
