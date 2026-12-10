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

const VIOLET = "124, 92, 255";
const CYAN = "63, 224, 240";

export function drawHand(
  ctx: CanvasRenderingContext2D,
  landmarks: ArrayLike<number>,
  v: Viewport,
  { time, accent }: { time: number; accent?: string },
) {
  const map = project(v);
  const pts: [number, number][] = [];
  for (let i = 0; i < 21; i++) pts.push(map(landmarks[i * 3], landmarks[i * 3 + 1]));

  // Scale strokes with the hand's size on screen.
  const palm = Math.hypot(pts[0][0] - pts[9][0], pts[0][1] - pts[9][1]);
  const unit = Math.max(1.2, Math.min(4, palm / 55));

  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Bones: a soft outer glow, then a crisp core.
  for (const pass of [0, 1]) {
    ctx.beginPath();
    for (const [a, b] of HAND_BONES) {
      ctx.moveTo(pts[a][0], pts[a][1]);
      ctx.lineTo(pts[b][0], pts[b][1]);
    }
    if (pass === 0) {
      ctx.strokeStyle = `rgba(${VIOLET}, 0.28)`;
      ctx.lineWidth = unit * 6;
    } else {
      ctx.strokeStyle = accent ?? `rgba(${VIOLET}, 0.95)`;
      ctx.lineWidth = unit * 1.6;
    }
    ctx.stroke();
  }

  // Signal travelling down each finger, so the overlay reads as "live".
  const travel = (time / 900) % 1;
  ctx.fillStyle = `rgba(${CYAN}, 0.9)`;
  for (let f = 0; f < 5; f++) {
    const base = f * 4 + 1;
    const seg = Math.min(3, Math.floor(travel * 4));
    const t = travel * 4 - seg;
    const a = seg === 0 ? pts[0] : pts[base + seg - 1];
    const b = pts[base + seg];
    ctx.globalAlpha = 0.25 + 0.5 * Math.sin(Math.PI * t);
    ctx.beginPath();
    ctx.arc(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, unit * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Joints.
  const pulse = 0.5 + 0.5 * Math.sin(time / 260);
  for (let i = 0; i < 21; i++) {
    const [x, y] = pts[i];
    if (i === 0) {
      const s = unit * 4;
      ctx.fillStyle = `rgba(${CYAN}, 0.95)`;
      ctx.beginPath();
      ctx.moveTo(x, y - s);
      ctx.lineTo(x + s, y);
      ctx.lineTo(x, y + s);
      ctx.lineTo(x - s, y);
      ctx.closePath();
      ctx.fill();
      continue;
    }
    if (isFingertip(i)) {
      ctx.strokeStyle = `rgba(${CYAN}, ${0.35 + 0.35 * pulse})`;
      ctx.lineWidth = unit;
      ctx.beginPath();
      ctx.arc(x, y, unit * (4.2 + pulse * 1.6), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = `rgba(${CYAN}, 0.45)`;
    ctx.beginPath();
    ctx.arc(x, y, unit * (isFingertip(i) ? 3.6 : 2.8), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e9fbff";
    ctx.beginPath();
    ctx.arc(x, y, unit * (isFingertip(i) ? 2.2 : 1.6), 0, Math.PI * 2);
    ctx.fill();
  }
}
