"use client";

import { ChevronDown, Info } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { CameraStage } from "@/components/camera/camera-stage";
import { HandFigure } from "@/components/hand-visualization/hand-figure";
import { useReferences } from "@/components/hand-visualization/references";
import type { FrameResult } from "@/features/computer-vision/engine";
import { signInfo, signSlug } from "@/features/model-inference/labels";
import { HoldGate } from "@/features/recognition/stabilizer";
import { useFrame, useVision } from "@/hooks/use-vision";
import { cn } from "@/lib/cn";
import { useSettings } from "@/stores/settings";
import { Dial, ReadingDetails, TechPanel } from "./readout";

interface Recent {
  id: number;
  label: string;
  at: number;
}

export function LiveStudio() {
  const { engine, snapshot } = useVision();
  const advanced = useSettings((s) => s.advanced);
  const holdMs = useSettings((s) => s.holdMs);
  const setSettings = useSettings((s) => s.set);
  const [recent, setRecent] = useState<Recent[]>([]);
  const [hold, setHold] = useState(0);
  const gate = useRef(new HoldGate({ holdMs, releaseMs: 250 }));
  useEffect(() => {
    gate.current.options.holdMs = holdMs;
  }, [holdMs]);
  const { data: refs } = useReferences();
  const reading = snapshot.reading;
  const info = reading.label ? signInfo(reading.label) : null;

  const onFrame = useCallback((frame: FrameResult) => {
    const accepted = gate.current.update(frame.time, frame.reading);
    setHold((h) => {
      const p = gate.current.progress(frame.reading);
      return Math.abs(p - h) > 0.04 || p === 0 ? p : h;
    });
    if (accepted) setRecent((r) => [{ id: frame.time, label: accepted, at: Date.now() }, ...r].slice(0, 14));
  }, []);
  useFrame(onFrame);

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_380px]">
      <section aria-labelledby="live-title" className="min-w-0">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 id="live-title" className="font-display text-3xl font-medium tracking-tight">
              Live recognition
            </h1>
            <p className="mt-1.5 max-w-xl text-muted">Make a letter shape with one hand. The model reads every camera frame, right here in your browser.</p>
          </div>
        </div>

        <CameraStage engine={engine} snapshot={snapshot} className="aspect-[4/5] w-full sm:aspect-video">
          {/* HUD: status chip and, on small screens, the reading itself. */}
          <div className="glass absolute left-3 top-3 z-10 flex items-center gap-2 rounded-full px-3 py-1.5 text-xs">
            <span className={cn("size-2 rounded-full", reading.hand ? "bg-emerald shadow-[0_0_10px_var(--emerald)]" : "animate-pulse bg-amber")} />
            {reading.hand ? "Hand found" : "Looking for a hand"}
            {advanced && <span className="num text-faint">{snapshot.fps} fps</span>}
          </div>
          <div className="glass absolute bottom-3 left-3 z-10 flex items-center gap-3 rounded-2xl py-2 pl-4 pr-3 lg:hidden">
            <span className="font-display text-4xl font-medium leading-none">{info?.glyph ?? "–"}</span>
            <span className="num text-sm text-muted">{info ? `${Math.round(reading.score * 100)}%` : reading.hand ? "Not sure" : "No hand"}</span>
          </div>
        </CameraStage>

        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-medium">Held signs</h2>
            <span className="text-xs text-faint">Hold a sign for {(holdMs / 1000).toFixed(1)} s to add it here</span>
          </div>
          <ol className="flex min-h-14 items-center gap-2 overflow-x-auto rounded-2xl border border-line bg-ink-1/60 px-3 py-2" aria-live="polite">
            {recent.length === 0 && <li className="text-sm text-faint">Nothing yet.</li>}
            <AnimatePresence initial={false}>
              {recent.map((r) => (
                <motion.li
                  key={r.id}
                  layout
                  initial={{ opacity: 0, scale: 0.6 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  className="grid h-10 min-w-10 shrink-0 place-items-center rounded-xl border border-line-strong bg-ink-2 px-2 font-display text-lg"
                  title={new Date(r.at).toLocaleTimeString()}
                >
                  {signInfo(r.label)?.glyph}
                </motion.li>
              ))}
            </AnimatePresence>
          </ol>
        </div>
      </section>

      <aside className="flex flex-col gap-4" aria-label="Recognition">
        <div className="surface hidden flex-col items-center p-6 lg:flex">
          <Dial reading={reading} hold={hold} size={232} />
          <p className="mt-3 h-5 text-sm text-muted">
            {info ? (info.kind === "control" ? info.name : `Letter ${info.name}`) : reading.hand ? "Hold the shape steady" : "Waiting for a hand"}
          </p>
          {info?.motion && (
            <p className="mt-2 flex items-start gap-2 rounded-xl bg-amber/10 px-3 py-2 text-xs text-amber">
              <Info size={14} className="mt-px shrink-0" /> {info.name} is signed with movement. This model sees only the hand shape.
            </p>
          )}
        </div>

        <div className="surface p-5">
          <ReadingDetails reading={reading} />
        </div>

        {info && refs?.references[info.id] && (
          <Link href={`/alphabet/${signSlug(info.id)}`} className="surface group flex items-center gap-4 p-4 transition-colors hover:border-line-strong">
            <HandFigure pose={refs.references[info.id].image} className="size-20 shrink-0" compact />
            <span>
              <span className="block text-sm font-medium">Reference shape for {info.name}</span>
              <span className="mt-0.5 block text-xs text-muted group-hover:text-text">Open in the alphabet</span>
            </span>
          </Link>
        )}

        <div className="surface overflow-hidden">
          <button
            type="button"
            className="flex w-full items-center justify-between px-5 py-4 text-sm font-medium"
            aria-expanded={advanced}
            onClick={() => setSettings({ advanced: !advanced })}
          >
            Technical details
            <ChevronDown size={16} className={cn("transition-transform", advanced && "rotate-180")} />
          </button>
          {advanced && (
            <div className="border-t border-line px-5 py-4">
              <TechPanel snapshot={snapshot} />
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
