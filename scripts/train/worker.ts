import { parentPort, workerData } from "node:worker_threads";
import { buildTree } from "./tree.ts";

const { X, y, rows, features, classes, seeds } = workerData as {
  X: SharedArrayBuffer;
  y: SharedArrayBuffer;
  rows: SharedArrayBuffer;
  features: number;
  classes: number;
  seeds: number[];
};

const Xa = new Float32Array(X);
const ya = new Uint8Array(y);
const rowsA = new Int32Array(rows);

for (const seed of seeds) {
  // buildTree reorders its own copy of the row list.
  const tree = buildTree(Xa, ya, rowsA.slice(), features, classes, seed);
  parentPort!.postMessage(tree, [tree.feature.buffer, tree.threshold.buffer, tree.right.buffer, tree.leaves.buffer] as ArrayBuffer[]);
}
