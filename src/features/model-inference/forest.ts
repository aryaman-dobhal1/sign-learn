// Random forest model: compact binary format and prediction.
//
// Same algorithm and defaults as scikit-learn's RandomForestClassifier used by
// the original train_model.py: bootstrap samples, sqrt(features) candidates per
// split, Gini impurity, fully grown trees, and probabilities averaged over
// trees (predict_proba). A sample goes left when x[feature] <= threshold.
//
// File layout (little-endian):
//   "SLRF" | u32 headerBytes | header JSON (padded to 4 bytes)
//   i32 roots[trees] | i8 feature[nodes] (pad) | f32 threshold[nodes]
//   i32 right[nodes] | f32 impure[impureValues]
// Left child of node i is i + 1. For a leaf (feature = -1), right < 0 means a
// pure leaf of class (-right - 1); otherwise right is an offset into impure,
// which holds that leaf's class probabilities.

export interface ForestHeader {
  version: 1;
  labels: string[];
  featureMode: "raw" | "normalized";
  featureVersion: number;
  features: number;
  trees: number;
  nodes: number;
  impureValues: number;
  /** MediaPipe handedness of the training photos; the other side is mirrored. */
  trainingHand: "Left" | "Right";
  trainedAt: string;
  samples: number;
  metrics?: Record<string, unknown>;
}

export interface Forest {
  header: ForestHeader;
  roots: Int32Array;
  feature: Int8Array;
  threshold: Float32Array;
  right: Int32Array;
  impure: Float32Array;
}

const MAGIC = 0x46524c53; // "SLRF"
const pad4 = (n: number) => (n + 3) & ~3;

export function predictProba(forest: Forest, x: ArrayLike<number>, out: Float32Array = new Float32Array(forest.header.labels.length)): Float32Array {
  const { roots, feature, threshold, right, impure } = forest;
  const classes = out.length;
  out.fill(0);
  for (let t = 0; t < roots.length; t++) {
    let i = roots[t];
    let f = feature[i];
    while (f >= 0) {
      i = x[f] <= threshold[i] ? i + 1 : right[i];
      f = feature[i];
    }
    const r = right[i];
    if (r < 0) out[-r - 1] += 1;
    else for (let c = 0; c < classes; c++) out[c] += impure[r + c];
  }
  for (let c = 0; c < classes; c++) out[c] /= roots.length;
  return out;
}

export function serializeForest(forest: Forest): Uint8Array {
  const json = new TextEncoder().encode(JSON.stringify(forest.header));
  const headerBytes = pad4(json.length);
  const n = forest.header.nodes;
  const size = 8 + headerBytes + forest.roots.length * 4 + pad4(n) + n * 4 + n * 4 + forest.impure.length * 4;
  const buf = new ArrayBuffer(size);
  const view = new DataView(buf);
  view.setUint32(0, MAGIC, true);
  view.setUint32(4, headerBytes, true);
  new Uint8Array(buf, 8, json.length).set(json);
  let o = 8 + headerBytes;
  new Int32Array(buf, o, forest.roots.length).set(forest.roots);
  o += forest.roots.length * 4;
  new Int8Array(buf, o, n).set(forest.feature);
  o += pad4(n);
  new Float32Array(buf, o, n).set(forest.threshold);
  o += n * 4;
  new Int32Array(buf, o, n).set(forest.right);
  o += n * 4;
  new Float32Array(buf, o, forest.impure.length).set(forest.impure);
  return new Uint8Array(buf);
}

export function parseForest(input: ArrayBuffer | Uint8Array): Forest {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  // Copy into a fresh, aligned buffer so typed-array views are valid.
  const buf = bytes.slice().buffer;
  const view = new DataView(buf);
  if (view.getUint32(0, true) !== MAGIC) throw new Error("Not a sign-learn forest model file.");
  const headerBytes = view.getUint32(4, true);
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, headerBytes)).replace(/\0+$/, "").trim()) as ForestHeader;
  const n = header.nodes;
  let o = 8 + headerBytes;
  const roots = new Int32Array(buf, o, header.trees);
  o += header.trees * 4;
  const feature = new Int8Array(buf, o, n);
  o += pad4(n);
  const threshold = new Float32Array(buf, o, n);
  o += n * 4;
  const right = new Int32Array(buf, o, n);
  o += n * 4;
  const impure = new Float32Array(buf, o, header.impureValues);
  return { header, roots, feature, threshold, right, impure };
}
