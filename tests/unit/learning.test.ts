import { describe, expect, it } from "vitest";
import { applySign, countWords, EMPTY_SPELL, lettersPerMinute, undo } from "@/features/fingerspelling/text";
import type { Attempt } from "@/features/learning-analytics/db";
import { activity, dayStreak, isLearned, letterStats, levelFor, needsWork, recommend } from "@/features/learning-analytics/stats";
import { LETTER_IDS } from "@/features/model-inference/labels";
import { DIFFICULTY, makePlan, missMessage, poolFor, WORDS, xpFor } from "@/features/practice/plan";

const spell = (...signs: string[]) => signs.reduce(applySign, EMPTY_SPELL);

describe("spelling", () => {
  it("types letters, spaces and deletes", () => {
    expect(spell("H", "I", "space", "Y", "O", "del").text).toBe("HI Y");
  });
  it("never adds a leading or double space", () => {
    expect(spell("space", "A", "space", "space").text).toBe("A ");
  });
  it("ignores unknown labels", () => {
    expect(spell("nothing", "A").text).toBe("A");
  });
  it("undoes step by step", () => {
    const s = spell("A", "B", "C");
    expect(undo(undo(s)).text).toBe("A");
  });
  it("counts words and speed", () => {
    expect(countWords(" HELLO  WORLD ")).toBe(2);
    expect(lettersPerMinute(30, 60_000)).toBe(30);
  });
});

const attempt = (target: string, correct: boolean, day = "2026-12-10", ms = 1500): Attempt => ({ at: Date.parse(day), day, target, recognised: correct ? target : "S", correct, ms, hinted: false, mode: "random:beginner" });

describe("learning statistics", () => {
  it("are based on practice outcomes", () => {
    const stats = letterStats([attempt("A", true), attempt("A", true), attempt("A", true), attempt("A", false), attempt("B", false), attempt("B", false), attempt("B", true)], LETTER_IDS);
    expect(stats.A.accuracy).toBe(0.75);
    expect(isLearned(stats.A)).toBe(true);
    expect(needsWork(stats.B)).toBe(true);
    expect(recommend(stats).ids[0]).toBe("B");
  });
  it("recommends untried letters when nothing is weak", () => {
    const stats = letterStats([attempt("A", true)], LETTER_IDS);
    expect(recommend(stats, 3).ids).toEqual(["B", "C", "D"]);
  });
  it("counts day streaks ending today or yesterday", () => {
    expect(dayStreak(["2026-12-08", "2026-12-09", "2026-12-10"], "2026-12-10")).toBe(3);
    expect(dayStreak(["2026-12-08", "2026-12-09"], "2026-12-10")).toBe(2);
    expect(dayStreak(["2026-12-07"], "2026-12-10")).toBe(0);
  });
  it("levels need 50·n² XP", () => {
    expect(levelFor(0).level).toBe(1);
    expect(levelFor(50).level).toBe(2);
    expect(levelFor(199).level).toBe(2);
    expect(levelFor(200).level).toBe(3);
  });
  it("activity covers the last n days in order", () => {
    const a = activity([attempt("A", true, "2026-12-10"), attempt("A", false, "2026-12-09")], "2026-12-10", 3);
    expect(a.map((d) => [d.day, d.attempts, d.correct])).toEqual([
      ["2026-12-08", 0, 0],
      ["2026-12-09", 1, 0],
      ["2026-12-10", 1, 1],
    ]);
  });
});

describe("practice plans", () => {
  it("difficulty changes the challenge, not recognition", () => {
    for (const d of Object.values(DIFFICULTY)) expect(Object.keys(d).sort()).toEqual(["limitMs", "reference", "wordLength"]);
  });
  it("beginner pools skip motion letters", () => {
    expect(poolFor("beginner")).not.toContain("J");
    expect(poolFor("advanced")).toContain("Z");
  });
  it("A to Z is the alphabet in order", () => {
    expect(makePlan("sequential", "beginner").challenges.map((c) => c.targets[0]).join("")).toBe("ABCDEFGHIJKLMNOPQRSTUVWXYZ");
  });
  it("random sessions never ask for the same letter twice in a row", () => {
    const ids = makePlan("random", "advanced", { seed: 3 }).challenges.map((c) => c.targets[0]);
    expect(ids).toHaveLength(15);
    ids.slice(1).forEach((id, i) => expect(id).not.toBe(ids[i]));
  });
  it("the daily challenge is the same all day and includes weak letters", () => {
    const a = makePlan("daily", "intermediate", { day: "2026-12-10", weak: ["R"], seed: 1 });
    const b = makePlan("daily", "intermediate", { day: "2026-12-10", weak: ["R"], seed: 99 });
    expect(a.challenges).toEqual(b.challenges);
    expect(a.challenges.map((c) => c.targets[0])).toContain("R");
    expect(a.challenges).toHaveLength(10);
  });
  it("words respect the difficulty's length and avoid J and Z", () => {
    const plan = makePlan("words", "advanced", { seed: 5 });
    for (const c of plan.challenges) {
      expect(c.word!.length).toBeGreaterThanOrEqual(4);
      expect(c.word!.length).toBeLessThanOrEqual(6);
    }
    expect(WORDS.join("")).not.toMatch(/[JZ]/);
  });
  it("custom sets only use the chosen letters", () => {
    const plan = makePlan("custom", "beginner", { custom: ["A", "B"], seed: 2 });
    expect(new Set(plan.challenges.map((c) => c.targets[0]))).toEqual(new Set(["A", "B"]));
    expect(makePlan("custom", "beginner", { custom: [] }).challenges).toHaveLength(0);
    expect(makePlan("custom", "beginner", { custom: ["A"] }).challenges.length).toBeGreaterThan(0);
  });
  it("rewards hint-free answers and streaks", () => {
    expect(xpFor({ hinted: false, streak: 1 })).toBeGreaterThan(xpFor({ hinted: true, streak: 1 }));
    expect(xpFor({ hinted: false, streak: 10 })).toBeGreaterThan(xpFor({ hinted: false, streak: 1 }));
  });
  it("miss messages are encouraging and specific", () => {
    expect(missMessage("A", "S")).toMatch(/looks a lot like A/);
    expect(missMessage("A", null)).toMatch(/try again/);
  });
});
