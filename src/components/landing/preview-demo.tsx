"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { HandFigure } from "@/components/hand-visualization/hand-figure";
import { useReferences } from "@/components/hand-visualization/references";
import { signInfo } from "@/features/model-inference/labels";
import { useMetrics } from "@/features/model-inference/metrics";
import { useReducedMotion } from "@/hooks/use-reduced-motion";

const SEQUENCE = ["S", "I", "G", "N"];

/**
 * A preview of the Live studio. It replays reference hand shapes; it is not a
 * camera and makes no predictions, and it says so.
 */
export function PreviewDemo() {
  const { data } = useReferences();
  const metrics = useMetrics();
  const reduced = useReducedMotion();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduced) return;
    const t = setInterval(() => setI((n) => (n + 1) % SEQUENCE.length), 1800);
    return () => clearInterval(t);
  }, [reduced]);
  const id = SEQUENCE[i];
  const recall = metrics?.perClass.find((c) => c.label === id)?.recall;

  return (
    <figure className="surface grain relative overflow-hidden p-3">
      <div className="relative grid gap-3 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="grid-texture relative aspect-[4/3] overflow-hidden rounded-2xl border border-line bg-ink-0">
          <span className="absolute left-3 top-3 z-10 rounded-full border border-amber/40 bg-amber/10 px-2.5 py-1 text-xs text-amber">Preview</span>
          {["left-3 top-3 border-l border-t", "right-3 top-3 border-r border-t", "left-3 bottom-3 border-b border-l", "right-3 bottom-3 border-b border-r"].map((c) => (
            <span key={c} className={`absolute size-5 border-cyan/50 ${c}`} aria-hidden="true" />
          ))}
          <HandFigure pose={data?.references[id]?.image ?? null} className="absolute inset-[10%]" title={`Reference shape for ${id}`} />
        </div>
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-line bg-ink-0/60 p-5">
          <div>
            <p className="text-xs text-faint">Reading</p>
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.p
                key={id}
                initial={{ opacity: 0, y: 14, filter: "blur(6px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -14, filter: "blur(6px)" }}
                transition={{ duration: 0.3 }}
                className="font-display text-7xl font-medium"
              >
                {id}
              </motion.p>
            </AnimatePresence>
            <p className="mt-2 text-sm text-muted">{signInfo(id)?.shape}</p>
          </div>
          <div className="text-xs text-faint">
            {recall !== undefined && recall > 0 && (
              <p className="num">
                {id} recognised correctly on {(recall * 100).toFixed(1)}% of held-out test photos.
              </p>
            )}
          </div>
        </div>
      </div>
      <figcaption className="px-2 pb-1 pt-3 text-xs text-faint">This preview replays reference shapes from the training set. It doesn&apos;t use your camera or make predictions. Open Live recognition to try the real thing.</figcaption>
    </figure>
  );
}

/** Headline model numbers, read from the metrics the training script wrote. */
export function ModelFacts() {
  const m = useMetrics();
  const pct = (v?: number) => (v === undefined ? "…" : `${(v * 100).toFixed(1)}%`);
  const items = [
    { value: pct(m?.final.laterFrames), label: "accuracy on held-out photos taken later in each recording" },
    { value: m ? m.samples.toLocaleString() : "…", label: "dataset photos where hand tracking found a hand" },
    { value: m ? String(m.trees) : "…", label: "decision trees voting on every frame" },
    { value: "21", label: "hand landmarks tracked per frame" },
  ];
  return (
    <dl className="grid grid-cols-2 gap-x-10 gap-y-10 lg:grid-cols-4">
      {items.map((it) => (
        <div key={it.label} className="border-t border-line-strong pt-4">
          <dt className="sr-only">{it.label}</dt>
          <dd className="num font-display text-[clamp(1.9rem,1.2rem+1.8vw,2.75rem)] font-medium tracking-tight">{it.value}</dd>
          <dd className="mt-2 text-sm text-muted">{it.label}</dd>
        </div>
      ))}
    </dl>
  );
}
