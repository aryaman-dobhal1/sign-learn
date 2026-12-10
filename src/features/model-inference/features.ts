// Turns MediaPipe hand landmarks into the feature vector the classifier reads.
//
// This file is imported by BOTH the training script (Node) and the browser,
// so training and live inference preprocess landmarks identically. Change it
// only together with a retrain (npm run train), and bump FEATURE_VERSION.

export const FEATURE_VERSION = 2;
export const LANDMARKS = 21;
export const FEATURES = LANDMARKS * 3;

/** Landmark indices from the MediaPipe hand model. */
export const WRIST = 0;
export const INDEX_MCP = 5;
export const MIDDLE_MCP = 9;
export const PINKY_MCP = 17;

export type FeatureMode = "raw" | "normalized";

export interface FeatureOptions {
  /** Frame width divided by height. MediaPipe divides x by width and y by height. */
  aspect: number;
  /** Mirror left-right, so a hand of the other side matches the training hand. */
  mirror: boolean;
}

/**
 * The original Python pipeline (extract_landmarks.py, train_model.py): the 63
 * image-normalised coordinates, unchanged. Kept for the comparison in
 * scripts/train, where it is shown to depend on where the hand is in the frame.
 */
export function rawFeatures(lm: ArrayLike<number>, out: Float32Array = new Float32Array(FEATURES)): Float32Array {
  for (let i = 0; i < FEATURES; i++) out[i] = lm[i];
  return out;
}

/**
 * Position-, size- and side-independent features:
 * 1. Convert to one unit (frame height) on every axis, so wide webcam frames
 *    and square training photos agree.
 * 2. Mirror x when the hand is on the other side from the training hand.
 * 3. Move the wrist to the origin.
 * 4. Divide by palm size (mean of wrist-to-middle-knuckle and index-to-pinky
 *    knuckle distances), which barely changes between hand shapes.
 */
export function normalizedFeatures(
  lm: ArrayLike<number>,
  { aspect, mirror }: FeatureOptions,
  out: Float32Array = new Float32Array(FEATURES),
): Float32Array {
  const sx = mirror ? -aspect : aspect;
  const wx = lm[0] * sx;
  const wy = lm[1];
  const wz = lm[2] * aspect;
  for (let i = 0; i < LANDMARKS; i++) {
    out[i * 3] = lm[i * 3] * sx - wx;
    out[i * 3 + 1] = lm[i * 3 + 1] - wy;
    out[i * 3 + 2] = lm[i * 3 + 2] * aspect - wz;
  }
  const scale = (distance(out, WRIST, MIDDLE_MCP) + distance(out, INDEX_MCP, PINKY_MCP)) / 2 || 1;
  for (let i = 0; i < FEATURES; i++) out[i] /= scale;
  return out;
}

function distance(p: Float32Array, a: number, b: number): number {
  const dx = p[a * 3] - p[b * 3];
  const dy = p[a * 3 + 1] - p[b * 3 + 1];
  const dz = p[a * 3 + 2] - p[b * 3 + 2];
  return Math.hypot(dx, dy, dz);
}
