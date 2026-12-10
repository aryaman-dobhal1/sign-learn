import { HAND_BONES, isFingertip } from "@/lib/hand";

export interface Viewport {
  /** Displayed (CSS) size of the stage. */
  width: number;
  height: number;
  /** Intrinsic video size. */
  videoWidth: number;
  videoHeight: number;
}

/**
 * Map MediaPipe's 0–1 frame coordinates onto a stage that shows the video with
 * object-fit: cover. Positions are exact; effects never move a landmark.
 */
export function project(v: Viewport) {
  const scale = Math.max(v.width / v.videoWidth, v.height / v.videoHeight);
  const w = v.videoWidth * scale;
  const h = v.videoHeight * scale;
  const ox = (v.width - w) / 2;
  const oy = (v.height - h) / 2;
  return (x: number, y: number): [number, number] => [ox + x * w, oy + y * h];
}

const VIOLET = [124, 92, 255];
const CYAN = [63, 224, 240];
const EMERALD = [61, 217, 164];

const rgba = (c: number[], a: number) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

/** How far along its finger a landmark is: 0 at the wrist, 1 at a fingertip. */
const depth = (i: number) => (i === 0 ? 0 : ((i - 1) % 4) / 3 * 0.75 + 0.25);

export interface DrawOptions {
  /** Animation clock (ms). */
  time: number;
  /** 0–1 overall opacity, for fading in and out. */
  alpha?: number;
  /** Briefly tint the hand (e.g. emerald when a sign is accepted), 0–1. */
  flash?: number;
  /** No travelling signal or pulsing rings. */
  still?: boolean;
}

/** Draw the hand skeleton from points already mapped to the stage (CSS px). */
export function drawHandPoints(ctx: CanvasRenderingContext2D, pts: [number, number][], { time, alpha = 1, flash = 0, still = false }: DrawOptions) {
  // Scale strokes with the hand's size on screen.
  const palm = Math.hypot(pts[0][0] - pts[9][0], pts[0][1] - pts[9][1]);
  const unit = Math.max(1.1, Math.min(4, palm / 58));
  const tint = (c: number[]) => (flash > 0 ? mix(c, EMERALD, flash) : c);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Soft halo under the whole skeleton.
  ctx.beginPath();
  for (const [a, b] of HAND_BONES) {
    ctx.moveTo(pts[a][0], pts[a][1]);
    ctx.lineTo(pts[b][0], pts[b][1]);
  }
  ctx.strokeStyle = rgba(tint(VIOLET), 0.22);
  ctx.lineWidth = unit * 7;
  ctx.stroke();

  // Bones: violet at the wrist warming to cyan at the fingertips.
  ctx.lineWidth = unit * 1.7;
  for (const [a, b] of HAND_BONES) {
    const g = ctx.createLinearGradient(pts[a][0], pts[a][1], pts[b][0], pts[b][1]);
    g.addColorStop(0, rgba(tint(mix(VIOLET, CYAN, depth(a) * 0.8)), 0.95));
    g.addColorStop(1, rgba(tint(mix(VIOLET, CYAN, depth(b) * 0.8)), 0.95));
    ctx.strokeStyle = g;
    ctx.beginPath();
    ctx.moveTo(pts[a][0], pts[a][1]);
    ctx.lineTo(pts[b][0], pts[b][1]);
    ctx.stroke();
  }

  // A signal travelling from the wrist out along each finger.
  if (!still) {
    const travel = (time / 1100) % 1;
    for (let f = 0; f < 5; f++) {
      const base = f * 4 + 1;
      const seg = Math.min(3, Math.floor(travel * 4));
      const t = travel * 4 - seg;
      const a = seg === 0 ? pts[0] : pts[base + seg - 1];
      const b = pts[base + seg];
      ctx.globalAlpha = alpha * (0.2 + 0.55 * Math.sin(Math.PI * travel));
      ctx.fillStyle = rgba(tint(CYAN), 1);
      ctx.beginPath();
      ctx.arc(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, unit * 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = alpha;
  }

  // Joints: a soft disc and a bright core; fingertips get a breathing ring.
  const pulse = still ? 0.5 : 0.5 + 0.5 * Math.sin(time / 320);
  for (let i = 0; i < 21; i++) {
    const [x, y] = pts[i];
    if (i === 0) {
      const s = unit * 3.6;
      ctx.fillStyle = rgba(tint(CYAN), 0.95);
      ctx.beginPath();
      ctx.moveTo(x, y - s);
      ctx.lineTo(x + s, y);
      ctx.lineTo(x, y + s);
      ctx.lineTo(x - s, y);
      ctx.closePath();
      ctx.fill();
      continue;
    }
    const tip = isFingertip(i);
    if (tip) {
      ctx.strokeStyle = rgba(tint(CYAN), 0.25 + 0.3 * pulse);
      ctx.lineWidth = unit * 0.9;
      ctx.beginPath();
      ctx.arc(x, y, unit * (4.4 + pulse * 1.4), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = rgba(tint(mix(VIOLET, CYAN, depth(i))), 0.4);
    ctx.beginPath();
    ctx.arc(x, y, unit * (tip ? 3.4 : 2.6), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#eefcff";
    ctx.beginPath();
    ctx.arc(x, y, unit * (tip ? 1.9 : 1.4), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
