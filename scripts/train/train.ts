// Train the sign-learn random forest from extracted landmarks.
//
//   node scripts/train/train.ts [landmarks.jsonl]
//
// Writes public/models/asl-forest.bin (the model), asl-forest.metrics.json
// (evaluation) and asl-references.json (reference hand shapes per letter).

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Worker } from "node:worker_threads";
import { FEATURES, FEATURE_VERSION, normalizedFeatures, rawFeatures } from "../../src/features/model-inference/features.ts";
import { type Forest, predictProba, serializeForest } from "../../src/features/model-inference/forest.ts";
import { assembleForest, rng, type TreeArrays } from "./tree.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const input = process.argv[2] || path.join(root, "scripts/out/landmarks.jsonl");
const outDir = path.join(root, "public/models");
const TREES = Number(process.env.TREES || 200);
const COMPARE_TREES = Number(process.env.COMPARE_TREES || 40);
const WORKERS = Number(process.env.WORKERS || Math.max(1, os.cpus().length - 1));

// Labels in display order. The dataset's "nothing" class has no hand in it,
// so it is not a sign: the app shows "no hand" when MediaPipe finds none.
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const LABELS = [...LETTERS, "space", "del"];

interface Row {
  label: string;
  file: string;
  hand: "Left" | "Right";
  score: number;
  lm: number[];
  world: number[];
}

const rows: Row[] = fs
  .readFileSync(input, "utf8")
  .split("\n")
  .filter(Boolean)
  .map((l) => JSON.parse(l) as Row)
  .filter((r) => LABELS.includes(r.label));

const handCounts = { Left: 0, Right: 0 };
for (const r of rows) handCounts[r.hand]++;
const trainingHand: "Left" | "Right" = handCounts.Right >= handCounts.Left ? "Right" : "Left";
console.log(`${rows.length} samples with a hand. Handedness: ${JSON.stringify(handCounts)}; training hand = ${trainingHand}`);

const C = LABELS.length;
const N = rows.length;
const y = new Uint8Array(new SharedArrayBuffer(N));
rows.forEach((r, i) => (y[i] = LABELS.indexOf(r.label)));

function featureMatrix(mode: "raw" | "normalized", data: Row[] = rows, lmOf: (r: Row, i: number) => number[] = (r) => r.lm) {
  const X = new Float32Array(new SharedArrayBuffer(data.length * FEATURES * 4));
  const v = new Float32Array(FEATURES);
  data.forEach((r, i) => {
    if (mode === "raw") rawFeatures(lmOf(r, i), v);
    // The photos are square (aspect 1). Hands of the other side are mirrored.
    else normalizedFeatures(lmOf(r, i), { aspect: 1, mirror: r.hand !== trainingHand }, v);
    X.set(v, i * FEATURES);
  });
  return X;
}

// ---------- splits ----------
const fileNumber = (r: Row) => Number(r.file.match(/(\d+)/)?.[1] ?? 0);

function randomSplit(seed = 42) {
  // Stratified 80/20, like train_test_split(..., stratify=y) in train_model.py.
  const random = rng(seed);
  const train: number[] = [];
  const test: number[] = [];
  for (let c = 0; c < C; c++) {
    const idx = rows.map((_, i) => i).filter((i) => y[i] === c);
    for (let i = idx.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [idx[i], idx[j]] = [idx[j], idx[i]];
    }
    const cut = Math.round(idx.length * 0.8);
    train.push(...idx.slice(0, cut));
    test.push(...idx.slice(cut));
  }
  return { train, test };
}

function laterFramesSplit() {
  // The photos are numbered frames of video, so neighbours are near-copies.
  // Hold out each letter's highest-numbered 20% to test on frames the model
  // has not seen a near-copy of.
  const train: number[] = [];
  const test: number[] = [];
  for (let c = 0; c < C; c++) {
    const idx = rows.map((_, i) => i).filter((i) => y[i] === c).sort((a, b) => fileNumber(rows[a]) - fileNumber(rows[b]));
    const cut = Math.round(idx.length * 0.8);
    train.push(...idx.slice(0, cut));
    test.push(...idx.slice(cut));
  }
  return { train, test };
}

// ---------- training ----------
async function trainForest(X: Float32Array, train: number[], trees: number, seed: number): Promise<Forest> {
  const rowsBuf = new Int32Array(new SharedArrayBuffer(train.length * 4));
  rowsBuf.set(train);
  const seeds = Array.from({ length: trees }, (_, i) => (seed * 7919 + i * 104729) >>> 0);
  const per = Math.ceil(trees / WORKERS);
  const results: TreeArrays[] = [];
  const started = Date.now();
  await Promise.all(
    Array.from({ length: WORKERS }, (_, w) => {
      const mine = seeds.slice(w * per, (w + 1) * per);
      if (!mine.length) return Promise.resolve();
      return new Promise<void>((resolve, reject) => {
        const worker = new Worker(new URL("./worker.ts", import.meta.url), {
          workerData: { X: X.buffer, y: y.buffer, rows: rowsBuf.buffer, features: FEATURES, classes: C, seeds: mine },
        });
        worker.on("message", (tree: TreeArrays) => {
          results.push(tree);
          if (results.length % 20 === 0) process.stdout.write(`  ${results.length}/${trees} trees (${((Date.now() - started) / 1000).toFixed(0)} s)\n`);
        });
        worker.on("error", reject);
        worker.on("exit", () => resolve());
      });
    }),
  );
  return assembleForest(results);
}


function evaluate(forest: Forest, X: Float32Array, test: number[], labels = y) {
  forest.header.labels = LABELS;
  const confusion = LABELS.map(() => new Array(C).fill(0));
  const probs = new Float32Array(C);
  let correct = 0;
  let confSum = 0;
  for (const i of test) {
    predictProba(forest, X.subarray(i * FEATURES, (i + 1) * FEATURES), probs);
    let p = 0;
    for (let c = 1; c < C; c++) if (probs[c] > probs[p]) p = c;
    confusion[labels[i]][p]++;
    if (p === labels[i]) correct++;
    confSum += probs[p];
  }
  return { accuracy: correct / test.length, meanTopScore: confSum / test.length, confusion };
}

/** Move and resize a hand in the frame, like a person standing elsewhere. */
function shifted(r: Row, random: () => number): number[] {
  const dx = (random() - 0.5) * 0.4;
  const dy = (random() - 0.5) * 0.4;
  const s = 0.6 + random() * 0.6;
  const wx = r.lm[0];
  const wy = r.lm[1];
  const out = r.lm.slice();
  for (let i = 0; i < 21; i++) {
    out[i * 3] = wx + (r.lm[i * 3] - wx) * s + dx;
    out[i * 3 + 1] = wy + (r.lm[i * 3 + 1] - wy) * s + dy;
    out[i * 3 + 2] = r.lm[i * 3 + 2] * s;
  }
  return out;
}

const pct = (v: number) => `${(v * 100).toFixed(1)}%`;

// ---------- 1. compare feature representations ----------
console.log(`\nComparing features with ${COMPARE_TREES}-tree forests (random 80/20 split)...`);
const split = randomSplit();
const later = laterFramesSplit();
const comparison: Record<string, Record<string, number>> = {};
const robustRandom = rng(7);
const moved = rows.map((r) => shifted(r, robustRandom));
for (const mode of ["raw", "normalized"] as const) {
  const X = featureMatrix(mode);
  const forest = await trainForest(X, split.train, COMPARE_TREES, 1);
  const base = evaluate(forest, X, split.test);
  const Xmoved = featureMatrix(mode, rows, (_r, i) => moved[i]);
  const movedEval = evaluate(forest, Xmoved, split.test);
  const forestLater = await trainForest(X, later.train, COMPARE_TREES, 1);
  const laterEval = evaluate(forestLater, X, later.test);
  comparison[mode] = { randomSplit: base.accuracy, laterFrames: laterEval.accuracy, handMovedInFrame: movedEval.accuracy };
  console.log(`  ${mode.padEnd(10)} random split ${pct(base.accuracy)} | later frames ${pct(laterEval.accuracy)} | hand moved/resized ${pct(movedEval.accuracy)}`);
}

// ---------- 2. final model ----------
const MODE = "normalized" as const;
console.log(`\nTraining the final ${TREES}-tree forest on ${MODE} features...`);
const X = featureMatrix(MODE);
const finalForest = await trainForest(X, split.train, TREES, 42);
const finalEval = evaluate(finalForest, X, split.test);
const laterForest = await trainForest(X, later.train, TREES, 42);
const laterEval = evaluate(laterForest, X, later.test);
console.log(`  random split ${pct(finalEval.accuracy)}, later frames ${pct(laterEval.accuracy)}`);

const perClass = LABELS.map((label, c) => {
  const row = laterEval.confusion[c];
  const total = row.reduce((a, b) => a + b, 0);
  const mistakes = row
    .map((n, p) => ({ label: LABELS[p], share: total ? n / total : 0 }))
    .filter((m) => m.label !== label && m.share >= 0.01)
    .sort((a, b) => b.share - a.share)
    .slice(0, 3);
  return { label, samples: rows.filter((r) => r.label === label).length, recall: total ? row[c] / total : 0, mistakes };
});

finalForest.header = {
  ...finalForest.header,
  version: 1,
  labels: LABELS,
  featureMode: MODE,
  featureVersion: FEATURE_VERSION,
  features: FEATURES,
  trainingHand,
  trainedAt: new Date().toISOString(),
  samples: split.train.length,
  metrics: { randomSplit: finalEval.accuracy, laterFrames: laterEval.accuracy },
};

fs.mkdirSync(outDir, { recursive: true });
const bin = serializeForest(finalForest);
fs.writeFileSync(path.join(outDir, "asl-forest.bin"), bin);
console.log(`\nModel: ${(bin.length / 1024 / 1024).toFixed(2)} MB, ${finalForest.header.nodes} nodes`);

// ---------- 3. reference hand shapes (medoids) ----------
// For each sign, the training photo whose normalized landmarks are closest to
// the class average. A real hand, so the pose is always physically possible.
const references: Record<string, { file: string; image: number[]; world: number[]; spread: number }> = {};
for (let c = 0; c < C; c++) {
  const idx = split.train.filter((i) => y[i] === c);
  if (!idx.length) continue;
  const mean = new Float64Array(FEATURES);
  for (const i of idx) for (let f = 0; f < FEATURES; f++) mean[f] += X[i * FEATURES + f] / idx.length;
  let best = idx[0];
  let bestD = Infinity;
  let spread = 0;
  for (const i of idx) {
    let d = 0;
    for (let f = 0; f < FEATURES; f++) d += (X[i * FEATURES + f] - mean[f]) ** 2;
    spread += Math.sqrt(d) / idx.length;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  const r = rows[best];
  const round = (v: number) => Math.round(v * 1e4) / 1e4;
  references[LABELS[c]] = {
    file: `${r.label}/${r.file}`,
    image: Array.from(X.subarray(best * FEATURES, (best + 1) * FEATURES), round),
    world: (r.hand === trainingHand ? r.world : r.world.map((v, k) => (k % 3 === 0 ? -v : v))).map(round),
    spread: round(spread),
  };
}

fs.writeFileSync(path.join(outDir, "asl-references.json"), JSON.stringify({ featureVersion: FEATURE_VERSION, trainingHand, references }));
fs.writeFileSync(
  path.join(outDir, "asl-forest.metrics.json"),
  JSON.stringify(
    {
      trainedAt: finalForest.header.trainedAt,
      samples: rows.length,
      trainSamples: split.train.length,
      trees: TREES,
      handedness: handCounts,
      trainingHand,
      comparison,
      final: { randomSplit: finalEval.accuracy, laterFrames: laterEval.accuracy, meanTopScore: finalEval.meanTopScore },
      perClass,
      labels: LABELS,
      confusionLaterFrames: laterEval.confusion,
    },
    null,
    2,
  ),
);
console.log("Wrote asl-forest.bin, asl-forest.metrics.json and asl-references.json");
