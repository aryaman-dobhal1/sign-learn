// One decision tree of the random forest, built the way scikit-learn's
// RandomForestClassifier builds them with its defaults:
// - bootstrap sample of the training rows, kept as per-row weights (counts)
// - at each node, candidate features drawn at random; at least
//   max_features = floor(sqrt(F)) are inspected, more only if none of them
//   can split the node
// - best split by weighted Gini impurity, threshold at the midpoint between
//   neighbouring distinct values (x <= threshold goes left)
// - grow until a node is pure or cannot be split (min_samples_split = 2)

import type { Forest, ForestHeader } from "../../src/features/model-inference/forest.ts";

export interface TreeArrays {
  feature: Int8Array;
  threshold: Float32Array;
  right: Int32Array; // child index, or leaf code (see forest.ts)
  leaves: Float32Array; // class distributions of impure leaves
}

/** Small, fast, seedable PRNG (mulberry32). */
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

export function buildTree(
  X: Float32Array,
  y: Uint8Array,
  rows: Int32Array, // training row ids
  features: number,
  classes: number,
  seed: number,
): TreeArrays {
  const random = rng(seed);
  const n = rows.length;

  // Bootstrap: draw n rows with replacement, stored as weights.
  const weight = new Float64Array(X.length / features);
  for (let i = 0; i < n; i++) weight[rows[Math.floor(random() * n)]] += 1;
  let count = 0;
  for (let i = 0; i < n; i++) if (weight[rows[i]] > 0) count++;
  const sample = new Int32Array(count);
  for (let i = 0, k = 0; i < n; i++) if (weight[rows[i]] > 0) sample[k++] = rows[i];

  const maxFeatures = Math.max(1, Math.floor(Math.sqrt(features)));
  const featureOrder = new Int32Array(features);
  const values = new Float32Array(X.length / features);
  const totals = new Float64Array(classes);
  const left = new Float64Array(classes);

  const feature: number[] = [];
  const threshold: number[] = [];
  const right: number[] = [];
  const leaves: number[] = [];

  // Explicit stack of [start, end, parentNode or -1 for a left/root child].
  // sample[start:end] holds the rows of the node; nodes are numbered in
  // pre-order so a left child is always parent + 1.
  const stack: [number, number, number][] = [[0, count, -1]];

  while (stack.length) {
    const [start, end, parentForRight] = stack.pop()!;
    const node = feature.length;
    if (parentForRight >= 0) right[parentForRight] = node;
    feature.push(-1);
    threshold.push(0);
    right.push(0);

    totals.fill(0);
    let total = 0;
    for (let i = start; i < end; i++) {
      const r = sample[i];
      totals[y[r]] += weight[r];
      total += weight[r];
    }
    let distinct = 0;
    for (let c = 0; c < classes; c++) if (totals[c] > 0) distinct++;

    let best = { score: Infinity, feature: -1, threshold: 0 };
    if (distinct > 1 && end - start >= 2) {
      for (let f = 0; f < features; f++) featureOrder[f] = f;
      for (let f = features - 1; f > 0; f--) {
        const j = Math.floor(random() * (f + 1));
        const t = featureOrder[f];
        featureOrder[f] = featureOrder[j];
        featureOrder[j] = t;
      }
      const segment = sample.subarray(start, end);
      for (let k = 0; k < features; k++) {
        if (k >= maxFeatures && best.feature >= 0) break;
        const f = featureOrder[k];
        for (let i = 0; i < segment.length; i++) values[segment[i]] = X[segment[i] * features + f];
        segment.sort((a, b) => values[a] - values[b]);
        if (values[segment[0]] === values[segment[segment.length - 1]]) continue; // constant here
        left.fill(0);
        let leftWeight = 0;
        for (let i = 0; i < segment.length - 1; i++) {
          const r = segment[i];
          left[y[r]] += weight[r];
          leftWeight += weight[r];
          const v = values[r];
          const next = values[segment[i + 1]];
          if (v === next) continue;
          const rightWeight = total - leftWeight;
          let gl = 0;
          let gr = 0;
          for (let c = 0; c < classes; c++) {
            const l = left[c];
            if (l > 0) gl += l * l;
            const rr = totals[c] - l;
            if (rr > 0) gr += rr * rr;
          }
          // Weighted Gini of the children (lower is better):
          // wl * (1 - sum(pl^2)) + wr * (1 - sum(pr^2))
          const score = leftWeight - gl / leftWeight + (rightWeight - gr / rightWeight);
          if (score < best.score) {
            let t = Math.fround((v + next) / 2);
            if (t >= next) t = v;
            best = { score, feature: f, threshold: t };
          }
        }
      }
    }

    if (best.feature < 0) {
      // Leaf: pure leaves store the class in `right` as -(class + 1).
      if (distinct === 1) {
        right[node] = -(totals.findIndex((v) => v > 0) + 1);
      } else {
        right[node] = leaves.length;
        for (let c = 0; c < classes; c++) leaves.push(totals[c] / total);
      }
      continue;
    }

    // Partition sample[start:end] around the chosen threshold.
    let lo = start;
    let hi = end - 1;
    while (lo <= hi) {
      if (X[sample[lo] * features + best.feature] <= best.threshold) lo++;
      else {
        const t = sample[lo];
        sample[lo] = sample[hi];
        sample[hi] = t;
        hi--;
      }
    }
    feature[node] = best.feature;
    threshold[node] = best.threshold;
    stack.push([lo, end, node]); // right child, numbered after the left subtree
    stack.push([start, lo, -1]); // left child = node + 1
  }

  return {
    feature: Int8Array.from(feature),
    threshold: Float32Array.from(threshold),
    right: Int32Array.from(right),
    leaves: Float32Array.from(leaves),
  };
}

/** Pack trees into one forest (node indices and leaf offsets made global). */
export function assembleForest(trees: TreeArrays[]): Forest {
  const nodes = trees.reduce((s, t) => s + t.feature.length, 0);
  const impureValues = trees.reduce((s, t) => s + t.leaves.length, 0);
  const roots = new Int32Array(trees.length);
  const feature = new Int8Array(nodes);
  const threshold = new Float32Array(nodes);
  const right = new Int32Array(nodes);
  const impure = new Float32Array(impureValues);
  let o = 0;
  let lo = 0;
  trees.forEach((t, k) => {
    roots[k] = o;
    feature.set(t.feature, o);
    threshold.set(t.threshold, o);
    for (let i = 0; i < t.right.length; i++) {
      const r = t.right[i];
      right[o + i] = t.feature[i] >= 0 ? r + o : r < 0 ? r : r + lo;
    }
    impure.set(t.leaves, lo);
    o += t.feature.length;
    lo += t.leaves.length;
  });
  const header = { trees: trees.length, nodes, impureValues } as ForestHeader;
  return { header, roots, feature, threshold, right, impure };
}
