import { describe, expect, it } from "vitest";
import { FEATURES, normalizedFeatures, rawFeatures } from "@/features/model-inference/features";

/** A plausible open hand in image coordinates (x, y in 0–1, z relative). */
function hand(seed = 1): number[] {
  const out: number[] = [];
  let s = seed;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647 - 0.5) * 0.02;
  for (let i = 0; i < 21; i++) out.push(0.5 + (i % 5) * 0.03 + r(), 0.7 - Math.floor(i / 4) * 0.06 + r(), r());
  return out;
}

const close = (a: Float32Array, b: Float32Array, eps = 1e-4) => a.every((v, i) => Math.abs(v - b[i]) < eps);

describe("feature extraction", () => {
  it("raw features are the 63 coordinates unchanged (original Python pipeline)", () => {
    const lm = hand();
    expect(Array.from(rawFeatures(lm))).toEqual(lm.map((v) => Math.fround(v)));
    expect(rawFeatures(lm).length).toBe(FEATURES);
  });

  it("puts the wrist at the origin", () => {
    const f = normalizedFeatures(hand(), { aspect: 1, mirror: false });
    expect([f[0], f[1], f[2]]).toEqual([0, 0, 0]);
  });

  it("ignores where the hand is in the frame", () => {
    const lm = hand();
    const moved = lm.map((v, i) => (i % 3 === 0 ? v - 0.2 : i % 3 === 1 ? v + 0.15 : v));
    expect(close(normalizedFeatures(lm, { aspect: 1, mirror: false }), normalizedFeatures(moved, { aspect: 1, mirror: false }))).toBe(true);
  });

  it("ignores how big the hand is", () => {
    const lm = hand();
    const big = lm.map((v, i) => (i % 3 === 2 ? v * 1.8 : 0.5 + (v - 0.5) * 1.8));
    expect(close(normalizedFeatures(lm, { aspect: 1, mirror: false }), normalizedFeatures(big, { aspect: 1, mirror: false }))).toBe(true);
  });

  it("corrects for wide frames: the same hand in a 16:9 frame matches the square photo", () => {
    const lm = hand();
    const aspect = 16 / 9;
    // A 16:9 frame divides x by a larger width.
    const wide = lm.map((v, i) => (i % 3 === 0 ? 0.5 + (v - 0.5) / aspect : i % 3 === 2 ? v / aspect : v));
    expect(close(normalizedFeatures(lm, { aspect: 1, mirror: false }), normalizedFeatures(wide, { aspect, mirror: false }))).toBe(true);
  });

  it("mirroring makes a left hand match the right hand", () => {
    const lm = hand();
    const flipped = lm.map((v, i) => (i % 3 === 0 ? 1 - v : v));
    expect(close(normalizedFeatures(lm, { aspect: 1, mirror: false }), normalizedFeatures(flipped, { aspect: 1, mirror: true }))).toBe(true);
  });
});
