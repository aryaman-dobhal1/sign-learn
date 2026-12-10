"use client";

import { AnimatePresence, motion } from "motion/react";
import { signInfo } from "@/features/model-inference/labels";
import type { EngineSnapshot } from "@/features/computer-vision/engine";
import type { Reading } from "@/features/recognition/stabilizer";
import { cn } from "@/lib/cn";

const pct = (v: number) => `${Math.round(v * 100)}%`;

/** Circular gauge: outer ring = tree agreement, inner ring = hold progress. */
export function Dial({ reading, hold = 0, size = 220, tone }: { reading: Reading; hold?: number; size?: number; tone?: "ok" | "warn" }) {
  const r = size / 2 - 10;
  const c = 2 * Math.PI * r;
  const r2 = r - 12;
  const c2 = 2 * Math.PI * r2;
  const info = reading.label ? signInfo(reading.label) : null;
  const score = reading.label ? reading.score : 0;
  const stroke = tone === "ok" ? "var(--emerald)" : "url(#dial-grad)";
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="absolute inset-0 -rotate-90" aria-hidden="true">
        <defs>
          <linearGradient id="dial-grad" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor="var(--violet)" />
            <stop offset="1" stopColor="var(--cyan)" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" strokeWidth="3" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={stroke}
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - score)}
          style={{ transition: "stroke-dashoffset 0.25s var(--ease-out)" }}
        />
        {hold > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r2}
            fill="none"
            stroke="var(--text)"
            strokeOpacity="0.85"
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray={c2}
            strokeDashoffset={c2 * (1 - hold)}
          />
        )}
      </svg>
      <div className="text-center" aria-live="polite" aria-atomic="true">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={info?.id ?? (reading.hand ? "unsure" : "none")}
            initial={{ opacity: 0, y: 14, filter: "blur(6px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -14, filter: "blur(6px)" }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className={cn("font-display font-medium leading-none", info ? "text-text" : "text-faint")}
            style={{ fontSize: info?.kind === "control" ? size * 0.2 : size * 0.4 }}
          >
            {info ? info.glyph : reading.hand ? "?" : "–"}
          </motion.div>
        </AnimatePresence>
        <span className="sr-only">{info ? `Recognised ${info.name}, ${pct(score)} tree agreement` : reading.hand ? "Hand found, sign not clear yet" : "No hand in view"}</span>
      </div>
    </div>
  );
}

export function ReadingDetails({ reading }: { reading: Reading }) {
  if (!reading.hand) return <p className="text-sm text-muted">No hand in view. Hold one hand up to the camera.</p>;
  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between">
        <span className="text-sm text-muted">Tree agreement</span>
        <span className="num font-display text-2xl">{pct(reading.label ? reading.score : 0)}</span>
      </div>
      <ul className="space-y-2" aria-label="Top guesses">
        {reading.top.map((t, i) => {
          const info = signInfo(t.label);
          return (
            <li key={t.label} className="grid grid-cols-[2.25rem_1fr_3rem] items-center gap-3">
              <span className={cn("font-display text-lg", i === 0 && reading.label ? "text-text" : "text-muted")}>{info?.glyph ?? t.label}</span>
              <span className="h-1.5 overflow-hidden rounded-full bg-ink-3">
                <span
                  className={cn("block h-full rounded-full", i === 0 ? "bg-gradient-to-r from-violet to-cyan" : "bg-faint/60")}
                  style={{ width: pct(t.score), transition: "width 0.25s var(--ease-out)" }}
                />
              </span>
              <span className="num text-right text-sm text-muted">{pct(t.score)}</span>
            </li>
          );
        })}
      </ul>
      {!reading.label && <p className="text-sm text-amber">Not sure yet. Hold the shape steady, or adjust the sensitivity in Settings.</p>}
      <p className="text-xs leading-relaxed text-faint">
        Agreement is the share of the model&apos;s 200 decision trees that vote for a sign, averaged over recent frames. It shows how sure the model is, not a
        calibrated probability.
      </p>
    </div>
  );
}

export function TechPanel({ snapshot }: { snapshot: EngineSnapshot }) {
  const rows: [string, string][] = [
    ["Hand detected", snapshot.reading.hand ? `Yes (${snapshot.handedness ?? "?"})` : "No"],
    ["Landmarks", String(snapshot.landmarkCount)],
    ["Frames per second", String(snapshot.fps)],
    ["Hand tracking", `${snapshot.detectMs.toFixed(1)} ms`],
    ["Letter model", `${snapshot.classifyMs.toFixed(2)} ms`],
    ["Stability", pct(snapshot.reading.agreement)],
    ["Camera", snapshot.resolution ? `${snapshot.resolution.width} × ${snapshot.resolution.height}` : "–"],
    ["Runs on", snapshot.delegate === "GPU" ? "GPU (WebGL)" : snapshot.delegate === "CPU" ? "CPU (WebAssembly)" : "–"],
  ];
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
      {rows.map(([k, v]) => (
        <div key={k} className="flex flex-col gap-0.5">
          <dt className="text-xs text-faint">{k}</dt>
          <dd className="num text-text">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
