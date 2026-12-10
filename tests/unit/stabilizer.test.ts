import { describe, expect, it } from "vitest";
import { HoldGate, Stabilizer } from "@/features/recognition/stabilizer";

const LABELS = ["A", "B", "C"];
const votes = (a: number, b: number, c: number) => Float32Array.from([a, b, c]);

function feed(s: Stabilizer, frames: (Float32Array | null)[], start = 0, step = 33) {
  return frames.map((f, i) => s.push(start + i * step, f, LABELS));
}

describe("Stabilizer", () => {
  it("settles on a steadily held sign", () => {
    const s = new Stabilizer({ smoothing: 0.5, threshold: 0.45, dropoutMs: 300 });
    const r = feed(s, Array(10).fill(votes(0.8, 0.1, 0.1)));
    expect(r.at(-1)!.label).toBe("A");
    expect(r.at(-1)!.heldMs).toBeGreaterThan(250);
    expect(r.at(-1)!.agreement).toBe(1);
  });

  it("ignores a single noisy frame", () => {
    const s = new Stabilizer({ smoothing: 0.6, threshold: 0.45, dropoutMs: 300 });
    const r = feed(s, [...Array(8).fill(votes(0.8, 0.1, 0.1)), votes(0.05, 0.9, 0.05), votes(0.8, 0.1, 0.1)]);
    expect(r.map((x) => x.label)).not.toContain("B");
  });

  it("reports nothing when the trees disagree", () => {
    const s = new Stabilizer({ smoothing: 0, threshold: 0.45, dropoutMs: 300 });
    const r = feed(s, [votes(0.35, 0.33, 0.32)]);
    expect(r[0].label).toBeNull();
    expect(r[0].hand).toBe(true);
  });

  it("clears after the hand has been gone for the dropout time", () => {
    const s = new Stabilizer({ smoothing: 0.5, threshold: 0.45, dropoutMs: 300 });
    feed(s, Array(5).fill(votes(0.9, 0.05, 0.05)));
    expect(s.push(200, null, LABELS).label).toBe("A"); // brief dropout tolerated
    const gone = s.push(1000, null, LABELS);
    expect(gone.label).toBeNull();
    expect(gone.hand).toBe(false);
  });
});

describe("HoldGate", () => {
  const reading = (label: string | null, heldMs: number) => ({ hand: true, label, score: 0.8, top: [], heldMs, agreement: 1 });

  it("accepts a sign once it has been held long enough", () => {
    const g = new HoldGate({ holdMs: 500, releaseMs: 200 });
    expect(g.update(0, reading("A", 300))).toBeNull();
    expect(g.progress(reading("A", 250))).toBeCloseTo(0.5);
    expect(g.update(100, reading("A", 520))).toBe("A");
  });

  it("does not repeat while the sign is still held", () => {
    const g = new HoldGate({ holdMs: 500, releaseMs: 200 });
    g.update(0, reading("A", 600));
    for (let t = 100; t < 3000; t += 100) expect(g.update(t, reading("A", 600 + t))).toBeNull();
  });

  it("allows the same letter again after the hand lets go", () => {
    const g = new HoldGate({ holdMs: 500, releaseMs: 200 });
    expect(g.update(0, reading("L", 600))).toBe("L");
    g.update(100, reading(null, 0));
    g.update(350, reading(null, 0)); // released for 250 ms
    expect(g.update(400, reading("L", 100))).toBeNull();
    expect(g.update(900, reading("L", 600))).toBe("L");
  });

  it("a release shorter than releaseMs does not re-arm", () => {
    const g = new HoldGate({ holdMs: 500, releaseMs: 200 });
    g.update(0, reading("L", 600));
    g.update(50, reading(null, 0));
    expect(g.update(100, reading("L", 600))).toBeNull();
  });
});
