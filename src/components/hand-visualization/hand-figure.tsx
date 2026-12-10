"use client";

import { useEffect, useId, useRef, useState } from "react";
import { FINGERTIPS, HAND_BONES, LANDMARK_NAMES, fingerOf } from "@/lib/hand";
import { cn } from "@/lib/cn";
import { useReducedMotion } from "@/hooks/use-reduced-motion";

/** Interpolate towards a target pose over `ms`, easing out. */
export function useMorph(target: number[] | null, ms = 650) {
  const [pose, setPose] = useState(target);
  const from = useRef<number[] | null>(target);
  const current = useRef<number[] | null>(target);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (!target) return;
    if (!current.current || reduced) {
      current.current = target;
      setPose(target);
      return;
    }
    from.current = current.current.slice();
    const start = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / ms);
      const e = 1 - Math.pow(1 - t, 3);
      const next = target.map((v, i) => from.current![i] + (v - from.current![i]) * e);
      current.current = next;
      setPose(next);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms, reduced]);
  return pose;
}

interface Props {
  /** 63 numbers: normalised x, y, z per landmark (y down). */
  pose: number[] | null;
  className?: string;
  /** Morph between poses when this changes. */
  animate?: boolean;
  labels?: boolean;
  /** Highlight one finger (0 thumb … 4 little). */
  finger?: number | null;
  /** Thin, low-key rendering for thumbnails. */
  compact?: boolean;
  title?: string;
}

/** The 21-point hand constellation, drawn from real landmark data. */
export function HandFigure({ pose: target, className, animate = true, labels = false, finger = null, compact = false, title }: Props) {
  const morphed = useMorph(animate ? target : null);
  const pose = animate ? morphed : target;
  const id = useId().replace(/:/g, "");
  if (!pose) return <div className={cn("aspect-square", className)} aria-hidden="true" />;

  const pts = Array.from({ length: 21 }, (_, i) => [pose[i * 3], pose[i * 3 + 1], pose[i * 3 + 2]] as const);
  // Fit the hand into a square view, centred, with padding.
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const span = Math.max(maxX - minX, maxY - minY) || 1;
  const size = 100;
  const pad = labels ? 22 : 12;
  const k = (size - pad * 2) / span;
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const P = pts.map(([x, y, z]) => ({ x: size / 2 + (x - cx) * k, y: size / 2 + (y - cy) * k, z }));
  // Nearer joints (more negative z) drawn slightly larger and brighter.
  const zs = pts.map((p) => p[2]);
  const zMin = Math.min(...zs);
  const zMax = Math.max(...zs);
  const depth = (z: number) => (zMax - zMin < 1e-6 ? 0.5 : 1 - (z - zMin) / (zMax - zMin));

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className={cn("overflow-visible", className)} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <defs>
        <linearGradient id={`bone-${id}`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="var(--violet)" />
          <stop offset="1" stopColor="var(--lavender)" />
        </linearGradient>
        {!compact && (
          <filter id={`glow-${id}`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="1.6" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        )}
      </defs>
      <g filter={compact ? undefined : `url(#glow-${id})`}>
        {HAND_BONES.map(([a, b]) => {
          const dim = finger !== null && fingerOf(b) !== finger;
          return (
            <line
              key={`${a}-${b}`}
              x1={P[a].x}
              y1={P[a].y}
              x2={P[b].x}
              y2={P[b].y}
              stroke={`url(#bone-${id})`}
              strokeWidth={compact ? 1.1 : 1.5}
              strokeLinecap="round"
              opacity={dim ? 0.2 : 0.55 + 0.45 * depth((pts[a][2] + pts[b][2]) / 2)}
            />
          );
        })}
        {P.map((p, i) => {
          const dim = finger !== null && fingerOf(i) !== finger && i !== 0;
          const tip = FINGERTIPS.includes(i);
          const r = (compact ? 1.1 : 1.5) + (tip ? 0.6 : 0) + depth(pts[i][2]) * (compact ? 0.4 : 0.8);
          return (
            <g key={i} opacity={dim ? 0.25 : 1}>
              {i === 0 ? (
                <rect x={p.x - r * 1.3} y={p.y - r * 1.3} width={r * 2.6} height={r * 2.6} transform={`rotate(45 ${p.x} ${p.y})`} fill="var(--cyan)" />
              ) : (
                <>
                  {tip && !compact && <circle cx={p.x} cy={p.y} r={r * 2.1} fill="none" stroke="var(--cyan)" strokeOpacity="0.45" strokeWidth="0.5" />}
                  <circle cx={p.x} cy={p.y} r={r * 1.6} fill="var(--cyan)" fillOpacity="0.28" />
                  <circle cx={p.x} cy={p.y} r={r} fill="#e9fbff" />
                </>
              )}
            </g>
          );
        })}
      </g>
      {labels &&
        P.map((p, i) => (
          <text key={i} x={p.x + 3.2} y={p.y - 2.4} fontSize="3" fill="var(--muted)" className="select-none">
            {i}
            <title>{LANDMARK_NAMES[i]}</title>
          </text>
        ))}
    </svg>
  );
}
