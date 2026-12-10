"use client";

import { Check, Copy, Delete, Eraser, Pause, Play, Space, Undo2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { CameraStage } from "@/components/camera/camera-stage";
import { Dial } from "@/components/recognition/readout";
import { Button } from "@/components/ui/button";
import { Range } from "@/components/ui/controls";
import { checkAchievements } from "@/features/achievements/achievements";
import type { FrameResult } from "@/features/computer-vision/engine";
import { applySign, countWords, edit, EMPTY_SPELL, lettersPerMinute, type SpellState, undo } from "@/features/fingerspelling/text";
import { db, today } from "@/features/learning-analytics/db";
import { signInfo } from "@/features/model-inference/labels";
import { HoldGate } from "@/features/recognition/stabilizer";
import { useFrame, useVision } from "@/hooks/use-vision";
import { cn } from "@/lib/cn";
import { play } from "@/lib/sound";
import { useSettings } from "@/stores/settings";

interface LogItem {
  id: number;
  sign: string;
  at: number;
}

export function SpellStudio() {
  const { engine, snapshot } = useVision();
  const holdMs = useSettings((s) => s.holdMs);
  const threshold = useSettings((s) => s.threshold);
  const setSettings = useSettings((s) => s.set);
  const [state, setState] = useState<SpellState>(EMPTY_SPELL);
  const [paused, setPaused] = useState(false);
  const [hold, setHold] = useState(0);
  const [log, setLog] = useState<LogItem[]>([]);
  const [flash, setFlash] = useState<{ id: number; sign: string } | null>(null);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [activeMs, setActiveMs] = useState(0);
  const [words, setWords] = useState<string[]>([]);
  const gate = useRef(new HoldGate({ holdMs, releaseMs: 280 }));
  const accent = useRef<string | null>(null);
  const pausedRef = useRef(paused);
  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);
  useEffect(() => {
    gate.current.options.holdMs = holdMs;
  }, [holdMs]);

  const accept = useCallback((sign: string, now: number) => {
    setState((s) => {
      const next = applySign(s, sign);
      // A space after letters completes a word.
      if (sign === "space" && next !== s) {
        const word = s.text.split(" ").pop() ?? "";
        if (word.length > 1) {
          setWords((w) => [word, ...w].slice(0, 20));
          void db.words.add({ at: Date.now(), day: today(), text: word, letters: word.length, ms: 0 }).then(() => checkAchievements(today())).then((fresh) => {
            fresh.forEach((a) => toast.success(`Achievement: ${a.title}`, { description: a.description }));
            if (fresh.length) play("achievement");
          });
          play("complete");
        }
      } else play("letter");
      return next;
    });
    setLog((l) => [{ id: now, sign, at: Date.now() }, ...l].slice(0, 40));
    setFlash({ id: now, sign });
    accent.current = "rgba(61, 217, 164, 0.95)";
    setTimeout(() => (accent.current = null), 260);
    setStartedAt((t) => t ?? Date.now());
  }, []);

  const onFrame = useCallback(
    (frame: FrameResult) => {
      if (pausedRef.current) return;
      const accepted = gate.current.update(frame.time, frame.reading);
      const p = gate.current.progress(frame.reading);
      setHold((h) => (Math.abs(p - h) > 0.04 || p === 0 ? p : h));
      if (accepted) accept(accepted, frame.time);
    },
    [accept],
  );
  useFrame(onFrame);

  // Time spent spelling (only while a hand is in view and not paused).
  useEffect(() => {
    if (!startedAt || paused) return;
    const t = setInterval(() => {
      if (engine.getSnapshot().reading.hand) setActiveMs((m) => m + 1000);
    }, 1000);
    return () => clearInterval(t);
  }, [startedAt, paused, engine]);

  // Keyboard: Backspace, Space, Ctrl/Cmd+Z, Escape to pause. Never while typing in a field.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable=true], [role=slider]")) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        setState(undo);
      } else if (e.key === "Backspace") {
        e.preventDefault();
        setState((s) => applySign(s, "del"));
      } else if (e.key === " " && !t.closest("button")) {
        e.preventDefault();
        setState((s) => applySign(s, "space"));
      } else if (e.key === "Escape") setPaused((p) => !p);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const letters = state.text.replace(/\s/g, "").length;
  const reading = snapshot.reading;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(state.text.trim());
      toast.success("Copied to the clipboard");
    } catch {
      toast.error("Couldn't copy. Select the text and copy it instead.");
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <div className="min-w-0">
        <h1 className="font-display text-3xl font-medium tracking-tight">Spell</h1>
        <p className="mt-1.5 max-w-xl text-muted">
          Fingerspell words letter by letter. Hold each sign for {(holdMs / 1000).toFixed(1)} s. To repeat a letter, drop your hand or change shape briefly between the two.
        </p>
        <CameraStage engine={engine} snapshot={snapshot} accentRef={accent} className="mt-4 aspect-[4/5] w-full sm:aspect-[4/3]" startLabel="Start spelling">
          <div className="absolute bottom-3 right-3 z-10 rounded-full bg-ink-0/60 p-1 backdrop-blur-md">
            <Dial reading={reading} hold={paused ? 0 : hold} size={112} />
          </div>
          {paused && (
            <div className="glass absolute left-3 top-3 z-10 rounded-full px-3 py-1.5 text-xs text-amber">Typing paused. Press Esc or Resume.</div>
          )}
        </CameraStage>

        <div className="surface mt-4 space-y-5 p-5">
          <div>
            <div className="mb-1 flex justify-between text-sm">
              <span>Hold time</span>
              <span className="num text-muted">{(holdMs / 1000).toFixed(1)} s</span>
            </div>
            <Range label="Hold time" value={holdMs} onChange={(v) => setSettings({ holdMs: v })} min={250} max={1500} step={50} />
          </div>
          <div>
            <div className="mb-1 flex justify-between text-sm">
              <span>Sensitivity</span>
              <span className="num text-muted">needs {Math.round(threshold * 100)}% agreement</span>
            </div>
            <Range label="Sensitivity" value={1 - threshold} onChange={(v) => setSettings({ threshold: Math.round((1 - v) * 100) / 100 })} min={0.2} max={0.8} step={0.01} />
          </div>
        </div>
      </div>

      <section className="flex min-w-0 flex-col gap-4" aria-label="Spelled text">
        <div className="surface relative flex min-h-64 flex-col p-6 lg:mt-[4.6rem]">
          <div className="flex-1 font-display text-3xl font-normal leading-snug tracking-wide break-words sm:text-4xl" aria-live="polite">
            {state.text.length === 0 && <span className="text-faint">Your words appear here</span>}
            {state.text.split("").map((ch, i) => (
              <motion.span
                key={`${i}-${ch}`}
                initial={i === state.text.length - 1 ? { opacity: 0, y: 12, color: "var(--emerald)" } : false}
                animate={{ opacity: 1, y: 0, color: "var(--text)" }}
                transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                className="inline-block whitespace-pre"
              >
                {ch}
              </motion.span>
            ))}
            {!paused && <span className="ml-1 inline-block h-[0.9em] w-[3px] translate-y-[0.12em] animate-pulse rounded bg-cyan" aria-hidden="true" />}
          </div>
          <AnimatePresence>
            {flash && (
              <motion.span
                key={flash.id}
                initial={{ opacity: 1, scale: 1 }}
                animate={{ opacity: 0, scale: 1.8 }}
                transition={{ duration: 0.7 }}
                className="pointer-events-none absolute right-6 top-5 font-display text-5xl text-emerald"
                aria-hidden="true"
                onAnimationComplete={() => setFlash(null)}
              >
                {signInfo(flash.sign)?.glyph}
              </motion.span>
            )}
          </AnimatePresence>
          <div className="mt-6 flex flex-wrap gap-2 border-t border-line pt-4">
            <Button size="sm" onClick={() => setState((s) => applySign(s, "space"))} title="Space">
              <Space size={15} /> Space
            </Button>
            <Button size="sm" onClick={() => setState((s) => applySign(s, "del"))} title="Backspace">
              <Delete size={15} /> Delete
            </Button>
            <Button size="sm" onClick={() => setState(undo)} disabled={!state.history.length} title="Ctrl+Z">
              <Undo2 size={15} /> Undo
            </Button>
            <Button size="sm" onClick={() => setState((s) => edit(s, ""))} disabled={!state.text}>
              <Eraser size={15} /> Clear
            </Button>
            <Button size="sm" onClick={copy} disabled={!state.text.trim()}>
              <Copy size={15} /> Copy
            </Button>
            <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setPaused((p) => !p)}>
              {paused ? <Play size={15} /> : <Pause size={15} />} {paused ? "Resume typing" : "Pause typing"}
            </Button>
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["Letters", String(letters)],
            ["Words", String(countWords(state.text))],
            ["Letters / min", activeMs > 5000 ? lettersPerMinute(letters, activeMs).toFixed(0) : "–"],
            ["Agreement", reading.label ? `${Math.round(reading.score * 100)}%` : "–"],
          ].map(([k, v]) => (
            <div key={k} className="surface px-4 py-3">
              <dt className="text-xs text-faint">{k}</dt>
              <dd className="num mt-1 font-display text-2xl">{v}</dd>
            </div>
          ))}
        </dl>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="surface p-5">
            <h2 className="text-sm font-medium">Recognition history</h2>
            <ol className="mt-3 flex flex-wrap gap-1.5">
              {log.length === 0 && <li className="text-sm text-faint">Accepted signs appear here.</li>}
              {log.map((l) => (
                <li key={l.id} className={cn("grid h-8 min-w-8 place-items-center rounded-lg border px-1.5 text-sm", l.sign === "del" ? "border-coral/30 text-coral" : l.sign === "space" ? "border-cyan/30 text-cyan" : "border-line-strong")}>
                  {signInfo(l.sign)?.glyph}
                </li>
              ))}
            </ol>
          </div>
          <div className="surface p-5">
            <h2 className="text-sm font-medium">Words this session</h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {words.length === 0 && <li className="text-sm text-faint">Sign Space after a word to complete it.</li>}
              {words.map((w, i) => (
                <li key={`${w}-${i}`} className="flex items-center gap-1.5 rounded-full border border-emerald/30 bg-emerald/10 px-3 py-1 text-sm text-emerald">
                  <Check size={13} /> {w}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <p className="text-xs text-faint">Shortcuts: Backspace deletes, Space adds a space, Ctrl+Z undoes, Esc pauses typing.</p>
      </section>
    </div>
  );
}
