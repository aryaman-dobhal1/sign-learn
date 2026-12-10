// MediaPipe hand topology: 21 landmarks and the bones that join them.

export const LANDMARK_NAMES = [
  "Wrist",
  "Thumb base",
  "Thumb lower joint",
  "Thumb upper joint",
  "Thumb tip",
  "Index knuckle",
  "Index lower joint",
  "Index upper joint",
  "Index tip",
  "Middle knuckle",
  "Middle lower joint",
  "Middle upper joint",
  "Middle tip",
  "Ring knuckle",
  "Ring lower joint",
  "Ring upper joint",
  "Ring tip",
  "Little knuckle",
  "Little lower joint",
  "Little upper joint",
  "Little tip",
] as const;

export const HAND_BONES: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [0, 17], [17, 18], [18, 19], [19, 20],
];

export const FINGERTIPS = [4, 8, 12, 16, 20];
export const isFingertip = (i: number) => FINGERTIPS.includes(i);

/** Which finger a landmark belongs to (0 = thumb ... 4 = little), wrist = -1. */
export const fingerOf = (i: number) => (i === 0 ? -1 : Math.floor((i - 1) / 4));

export type Vec3 = [number, number, number];

/** Split a flat [x0,y0,z0,x1,...] array into points. */
export function toPoints(flat: ArrayLike<number>): Vec3[] {
  const pts: Vec3[] = [];
  for (let i = 0; i < 21; i++) pts.push([flat[i * 3], flat[i * 3 + 1], flat[i * 3 + 2]]);
  return pts;
}
