import { describe, expect, it } from "vitest";
import { type Forest, parseForest, predictProba, serializeForest } from "@/features/model-inference/forest";
import { assembleForest, buildTree, rng } from "../../scripts/train/tree";

// Three well-separated clusters in 4 dimensions.
function data(n = 300) {
  const rand = rng(7);
  const X = new Float32Array(n * 4);
  const y = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const c = i % 3;
    y[i] = c;
    for (let f = 0; f < 4; f++) X[i * 4 + f] = c * 2 + (f === c ? 3 : 0) + rand() * 0.8;
  }
  return { X, y };
}

function train(trees = 15): Forest {
  const { X, y } = data();
  const rows = Int32Array.from({ length: y.length }, (_, i) => i);
  const forest = assembleForest(Array.from({ length: trees }, (_, t) => buildTree(X, y, rows, 4, 3, 100 + t)));
  forest.header = { ...forest.header, version: 1, labels: ["a", "b", "c"], featureMode: "normalized", featureVersion: 2, features: 4 } as Forest["header"];
  return forest;
}

describe("random forest", () => {
  it("learns separable classes", () => {
    const forest = train();
    const { X, y } = data(90);
    let right = 0;
    for (let i = 0; i < y.length; i++) {
      const p = predictProba(forest, X.subarray(i * 4, i * 4 + 4));
      if (p.indexOf(Math.max(...p)) === y[i]) right++;
    }
    expect(right / y.length).toBeGreaterThan(0.95);
  });

  it("probabilities are vote shares that sum to 1", () => {
    const forest = train(10);
    const p = predictProba(forest, [0, 0, 0, 0]);
    expect(p.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 5);
    for (const v of p) expect(v * 10).toBeCloseTo(Math.round(v * 10), 4);
  });

  it("is deterministic for a seed", () => {
    const a = train(5);
    const b = train(5);
    expect(Array.from(a.threshold)).toEqual(Array.from(b.threshold));
  });

  it("predicts the same after saving and loading (the browser reads this file)", () => {
    const forest = train();
    const loaded = parseForest(serializeForest(forest));
    expect(loaded.header.labels).toEqual(["a", "b", "c"]);
    const { X } = data(60);
    for (let i = 0; i < 60; i++) {
      const x = X.subarray(i * 4, i * 4 + 4);
      expect(Array.from(predictProba(loaded, x))).toEqual(Array.from(predictProba(forest, x)));
    }
  });

  it("rejects files that are not a forest", () => {
    expect(() => parseForest(new Uint8Array(32))).toThrow();
  });
});
