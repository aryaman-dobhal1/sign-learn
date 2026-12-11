import * as THREE from "three";

// A looping demonstration of how to form a sign: start from an open hand in the
// same orientation, curl the fingers into the shape one after another (thumb
// first), hold it, then relax. J and Z also trace their path while held.
// Everything here works in scene units (y up), after `toScene`.

export type DemoPhase = "open" | "form" | "hold" | "trace" | "release";
export type DemoMotion = "J" | "Z";

const CHAINS = [
  [1, 2, 3, 4],
  [5, 6, 7, 8],
  [9, 10, 11, 12],
  [13, 14, 15, 16],
  [17, 18, 19, 20],
];

/** Fingertip that draws the letter. */
export const TRACE_TIP: Record<DemoMotion, number> = { J: 20, Z: 8 };

/** The same hand with every finger straight, keeping its orientation and bone lengths. */
export function openPose(target: THREE.Vector3[], out: THREE.Vector3[]) {
  out.forEach((v, i) => v.copy(target[i]));
  const d = new THREE.Vector3();
  const side = new THREE.Vector3();
  const up = new THREE.Vector3();
  CHAINS.forEach((chain, f) => {
    if (f === 0) {
      // Thumb: out to the side, angled up towards the fingers.
      up.subVectors(target[9], target[0]).normalize();
      side.subVectors(target[1], target[5]);
      side.addScaledVector(up, -side.dot(up)).normalize();
      d.copy(side).addScaledVector(up, 0.75).normalize();
    } else {
      d.subVectors(target[chain[0]], target[0]).normalize();
    }
    for (let j = 1; j < chain.length; j++) {
      const len = target[chain[j]].distanceTo(target[chain[j - 1]]);
      out[chain[j]].copy(out[chain[j - 1]]).addScaledVector(d, len);
    }
  });
}

/** Per-bone data for rotating each finger from the open pose to the target. */
export interface Blend {
  from: THREE.Vector3[];
  turn: THREE.Quaternion[];
  len: number[];
}

export function makeBlend(open: THREE.Vector3[], target: THREE.Vector3[]): Blend {
  const from = Array.from({ length: 21 }, () => new THREE.Vector3());
  const turn = Array.from({ length: 21 }, () => new THREE.Quaternion());
  const len = new Array<number>(21).fill(0);
  const b = new THREE.Vector3();
  for (const chain of CHAINS) {
    for (let j = 1; j < chain.length; j++) {
      const c = chain[j];
      const p = chain[j - 1];
      from[c].subVectors(open[c], open[p]).normalize();
      b.subVectors(target[c], target[p]);
      len[c] = b.length();
      turn[c].setFromUnitVectors(from[c], b.normalize());
    }
  }
  return { from, turn, len };
}

const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const q = new THREE.Quaternion();
const ID = new THREE.Quaternion();
const dir = new THREE.Vector3();

/** Pose with finger f curled by amount t(f), written into `out`. */
export function blendPose(target: THREE.Vector3[], blend: Blend, t: (finger: number) => number, out: THREE.Vector3[]) {
  out.forEach((v, i) => v.copy(target[i]));
  CHAINS.forEach((chain, f) => {
    const k = t(f);
    for (let j = 1; j < chain.length; j++) {
      const c = chain[j];
      q.copy(ID).slerp(blend.turn[c], k);
      dir.copy(blend.from[c]).applyQuaternion(q);
      out[c].copy(out[chain[j - 1]]).addScaledVector(dir, blend.len[c]);
    }
  });
}

/**
 * Path of the tracing fingertip (camera view, y up): `path` holds offsets from where
 * the trace starts, `start` is where to place the hand so the whole trace is centred.
 */
export function tracePath(motion: DemoMotion, n = 72): { path: THREE.Vector3[]; start: THREE.Vector3 } {
  const pts: THREE.Vector3[] = [];
  if (motion === "Z") {
    // Seen from the front, so the signer's Z appears mirrored.
    const corners = [
      [0.95, 0.85],
      [-0.95, 0.85],
      [0.95, -0.85],
      [-0.95, -0.85],
    ];
    const seg = corners.slice(1).map((c, i) => Math.hypot(c[0] - corners[i][0], c[1] - corners[i][1]));
    const total = seg.reduce((a, b) => a + b, 0);
    for (let i = 0; i < n; i++) {
      let s = (i / (n - 1)) * total;
      let k = 0;
      while (k < seg.length - 1 && s > seg[k]) s -= seg[k++];
      const u = Math.min(1, s / seg[k]);
      const [x0, y0] = corners[k];
      const [x1, y1] = corners[k + 1];
      pts.push(new THREE.Vector3(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, 0));
    }
  } else {
    // Down, then hook towards the signer's thumb side (the viewer's right).
    const down = 1.4;
    const r = 0.55;
    const arc = Math.PI * r;
    const total = down + arc;
    for (let i = 0; i < n; i++) {
      const s = (i / (n - 1)) * total;
      if (s <= down) pts.push(new THREE.Vector3(0, -s, 0));
      else {
        const a = Math.PI + ((s - down) / arc) * Math.PI;
        pts.push(new THREE.Vector3(r + Math.cos(a) * r, -down + Math.sin(a) * r, 0));
      }
    }
  }
  // Centre the path on the origin so the hand stays in frame.
  const box = new THREE.Box3().setFromPoints(pts);
  const c = box.getCenter(new THREE.Vector3());
  const start = pts[0].clone().sub(c);
  return { path: pts.map((p) => p.clone().sub(pts[0])), start };
}

export interface Timeline {
  open: number;
  form: number;
  hold: number;
  trace: number;
  after: number;
  release: number;
  total: number;
}

export function timeline(motion: DemoMotion | null): Timeline {
  const t = { open: 0.9, form: 1.6, hold: motion ? 0.5 : 1.8, trace: motion ? 2.6 : 0, after: motion ? 0.7 : 0, release: 1.1 };
  return { ...t, total: t.open + t.form + t.hold + t.trace + t.after + t.release };
}

export interface DemoFrame {
  phase: DemoPhase;
  /** Curl amount per finger, 0 open … 1 formed. */
  curl: (finger: number) => number;
  /** 0 … 1 progress along the trace path. */
  trace: number;
}

/** State of the demonstration `time` seconds into a cycle. */
export function demoAt(time: number, tl: Timeline): DemoFrame {
  let t = time % tl.total;
  const stagger = (u: number) => (f: number) => smooth((u - f * 0.11) / 0.56);
  if (t < tl.open) return { phase: "open", curl: () => 0, trace: 0 };
  t -= tl.open;
  if (t < tl.form) return { phase: "form", curl: stagger(t / tl.form), trace: 0 };
  t -= tl.form;
  if (t < tl.hold) return { phase: "hold", curl: () => 1, trace: 0 };
  t -= tl.hold;
  if (t < tl.trace) return { phase: "trace", curl: () => 1, trace: smooth(t / tl.trace) };
  t -= tl.trace;
  if (t < tl.after) return { phase: "hold", curl: () => 1, trace: 1 };
  t -= tl.after;
  const u = t / tl.release;
  return { phase: "release", curl: (f) => 1 - stagger(u)(f), trace: tl.trace ? 1 - smooth(u) : 0 };
}
