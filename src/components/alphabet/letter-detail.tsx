"use client";

import { ArrowLeft, ArrowRight, Box, Camera, Minus, Pause, PenLine, Play, Plus, RotateCcw, Target } from "lucide-react";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { HandFigure } from "@/components/hand-visualization/hand-figure";
import type { DemoMotion, DemoPhase } from "@/components/hand-visualization/demo";
import { HandScene, type HandSceneHandle } from "@/components/hand-visualization/hand-scene";
import { useReferences } from "@/components/hand-visualization/references";
import { ButtonLink, IconButton } from "@/components/ui/button";
import { Range, Toggle } from "@/components/ui/controls";
import { isLearned, letterStats, needsWork } from "@/features/learning-analytics/stats";
import { SIGNS, signInfo, signSlug } from "@/features/model-inference/labels";
import { useMetrics } from "@/features/model-inference/metrics";
import { useHistory } from "@/hooks/use-history";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { cn } from "@/lib/cn";

const FINGERS = ["Thumb", "Index", "Middle", "Ring", "Little"];

export function LetterDetail({ id }: { id: string }) {
  const info = signInfo(id)!;
  const { data: refs, error } = useReferences();
  const metrics = useMetrics();
  const history = useHistory();
  const scene = useRef<HandSceneHandle>(null);
  const [view, setView] = useState<"3d" | "diagram">("3d");
  const [speed, setSpeed] = useState(1);
  const [plain, setPlain] = useState(false);
  const [labels, setLabels] = useState(false);
  const [finger, setFinger] = useState<number | null>(null);
  const [playing, setPlaying] = useState(true);
  const [phase, setPhase] = useState<DemoPhase | null>(null);
  const reduced = useReducedMotion();
  const motion: DemoMotion | null = id === "J" || id === "Z" ? id : null;
  const steps = ["Start with an open hand", "Form the shape", motion ? `Trace the ${motion}` : "Hold it still"];
  const step = phase === "form" ? 1 : phase === "hold" || phase === "trace" ? 2 : phase ? 0 : -1;

  const ref = refs?.references[id];
  const i = SIGNS.findIndex((s) => s.id === id);
  const prev = SIGNS[(i - 1 + SIGNS.length) % SIGNS.length];
  const next = SIGNS[(i + 1) % SIGNS.length];
  const model = metrics?.perClass.find((c) => c.label === id);
  const st = useMemo(() => letterStats(history?.attempts ?? [], [id])[id], [history, id]);
  const myMistakes = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const a of history?.attempts ?? []) if (a.target === id && !a.correct && a.recognised) counts[a.recognised] = (counts[a.recognised] ?? 0) + 1;
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3);
  }, [history, id]);

  return (
    <div>
      <nav aria-label="Letters" className="flex items-center justify-between gap-3">
        <Link href="/alphabet" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-text">
          <ArrowLeft size={15} /> Alphabet
        </Link>
        <div className="flex gap-1.5">
          <Link href={`/alphabet/${signSlug(prev.id)}`} className="rounded-full border border-line px-3 py-1.5 text-sm text-muted hover:text-text" aria-label={`Previous: ${prev.name}`}>
            <ArrowLeft size={14} className="mr-1 inline" />
            {prev.kind === "control" ? prev.name : prev.glyph}
          </Link>
          <Link href={`/alphabet/${signSlug(next.id)}`} className="rounded-full border border-line px-3 py-1.5 text-sm text-muted hover:text-text" aria-label={`Next: ${next.name}`}>
            {next.kind === "control" ? next.name : next.glyph}
            <ArrowRight size={14} className="ml-1 inline" />
          </Link>
        </div>
      </nav>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <section aria-label="Hand shape viewer" className="surface relative overflow-hidden">
          <div className="relative z-10 flex items-start justify-between gap-3 px-5 pt-4 sm:pointer-events-none sm:absolute sm:inset-x-0 sm:top-0 sm:pl-5 sm:pr-4">
          <div className="sm:pointer-events-auto">
            <h1 className={cn("font-display font-medium leading-none tracking-tight", info.kind === "control" ? "text-5xl" : "text-8xl")}>{info.kind === "control" ? info.name : info.glyph}</h1>
            {info.motion && <p className="mt-2 rounded-full bg-amber/15 px-2.5 py-1 text-xs text-amber">Signed with motion</p>}
          </div>
          <div role="tablist" aria-label="View" className="flex shrink-0 rounded-full sm:pointer-events-auto border border-line bg-ink-0/60 p-1 backdrop-blur">
            {(
              [
                ["3d", "3D", Box],
                ["diagram", "Diagram", PenLine],
              ] as const
            ).map(([v, label, Icon]) => (
              <button
                key={v}
                role="tab"
                aria-selected={view === v}
                onClick={() => setView(v)}
                className={cn("flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm", view === v ? "bg-text text-ink-0" : "text-muted hover:text-text")}
              >
                <Icon size={14} /> {label}
              </button>
            ))}
          </div>
          </div>

          <div className="aspect-square w-full sm:aspect-[4/3]">
            {error && <p className="grid h-full place-items-center px-8 text-center text-muted">{error} Reload the page to try again.</p>}
            {view === "3d" ? (
              <div className="relative h-full w-full">
                <HandScene
                  ref={scene}
                  pose={ref?.world ?? null}
                  interactive
                  speed={speed}
                  plain={plain}
                  demo={playing}
                  motion={motion}
                  onPhase={setPhase}
                  className="h-full w-full cursor-grab active:cursor-grabbing"
                  label={`3D hand forming ${info.name}${motion ? ` and tracing its movement` : ""}. Drag to rotate.`}
                />
                {playing && !reduced && step >= 0 && (
                  <ol aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-3 flex flex-wrap justify-center gap-1.5 px-4">
                    {steps.map((label, n) => (
                      <li
                        key={label}
                        className={cn(
                          "rounded-full border px-3 py-1 text-xs backdrop-blur transition-colors duration-300",
                          n === step ? "border-cyan/60 bg-cyan/15 text-ice" : "border-line bg-ink-0/60 text-faint",
                        )}
                      >
                        <span className="num mr-1.5 opacity-70">{n + 1}</span>
                        {label}
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            ) : (
              <div className="grid h-full place-items-center p-6 pt-20">
                <HandFigure pose={ref?.image ?? null} labels={labels} finger={finger} className="h-full max-h-[520px] w-full" title={`Diagram of the ${info.name} hand shape`} />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-line px-5 py-4">
            {view === "3d" ? (
              <>
                <div className="flex gap-1.5">
                  {!reduced && (
                    <IconButton label={playing ? "Pause the demonstration" : "Play the demonstration"} aria-pressed={playing} onClick={() => setPlaying(!playing)}>
                      {playing ? <Pause size={16} /> : <Play size={16} />}
                    </IconButton>
                  )}
                  <IconButton label="Zoom out" onClick={() => scene.current?.zoom(0.85)}>
                    <Minus size={16} />
                  </IconButton>
                  <IconButton label="Zoom in" onClick={() => scene.current?.zoom(1.18)}>
                    <Plus size={16} />
                  </IconButton>
                  <IconButton label="Reset view" onClick={() => scene.current?.reset()}>
                    <RotateCcw size={16} />
                  </IconButton>
                </div>
                <label className="flex min-w-48 flex-1 items-center gap-3 text-sm text-muted">
                  Speed
                  <Range label="Animation speed" value={speed} onChange={setSpeed} min={0} max={2} step={0.1} />
                </label>
                <label className="flex items-center gap-2.5 text-sm text-muted">
                  Skeleton only <Toggle checked={plain} onChange={setPlain} label="Skeleton only" />
                </label>
              </>
            ) : (
              <>
                <label className="flex items-center gap-2.5 text-sm text-muted">
                  Joint labels <Toggle checked={labels} onChange={setLabels} label="Joint labels" />
                </label>
                <div role="group" aria-label="Highlight a finger" className="flex flex-wrap gap-1.5">
                  {FINGERS.map((f, n) => (
                    <button
                      key={f}
                      aria-pressed={finger === n}
                      onClick={() => setFinger(finger === n ? null : n)}
                      className={cn("rounded-full border px-3 py-1 text-xs", finger === n ? "border-cyan/60 bg-cyan/15 text-ice" : "border-line text-muted hover:text-text")}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
          {view === "3d" && motion && (
            <p className="px-5 pb-2 text-xs text-amber">
              The trail shows the movement as someone facing you would see it, so the {motion} {motion === "Z" ? "looks reversed" : "hooks to the right"}. The movement is drawn for teaching; recognition only checks the still hand shape.
            </p>
          )}
          {ref && <p className="px-5 pb-4 text-xs text-faint">Landmarks from the training photo closest to the average {info.name} ({ref.file.split("/").pop()}). {view === "3d" && !reduced ? " The hand opens and closes to show how the shape is formed; pause to inspect the final shape." : ""} Drag to rotate, scroll to zoom.</p>}
        </section>

        <div className="flex flex-col gap-4">
          <section className="surface p-6">
            <h2 className="font-medium">How to form it</h2>
            <p className="mt-2 text-muted">{info.shape}</p>
            <ul className="mt-4 space-y-2">
              {info.details.map((d) => (
                <li key={d} className="flex gap-2.5 text-sm">
                  <span className="mt-2 size-1.5 shrink-0 rounded-full bg-cyan" aria-hidden="true" />
                  {d}
                </li>
              ))}
            </ul>
            {info.motion && <p className="mt-4 text-sm text-amber">The real sign moves. This app recognises still frames only, so it checks the hand shape, not the movement.</p>}
            {info.kind === "control" && <p className="mt-4 text-sm text-amber">This is a gesture from the training dataset, not part of ASL. Spell mode uses it as a keyboard key.</p>}
          </section>

          {(info.lookAlikes.length > 0 || (model && model.mistakes.length > 0)) && (
            <section className="surface p-6">
              <h2 className="font-medium">Common mistakes</h2>
              {info.lookAlikes.length > 0 && (
                <>
                  <p className="mt-2 text-sm text-muted">Learners often mix it up with:</p>
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {info.lookAlikes.map((l) => (
                      <li key={l}>
                        <Link href={`/alphabet/${signSlug(l)}`} className="flex items-center gap-2 rounded-xl border border-line py-1 pl-1 pr-3 hover:border-violet/60">
                          <HandFigure pose={refs?.references[l]?.image ?? null} compact animate={false} className="w-10" />
                          <span className="font-display text-lg">{signInfo(l)?.glyph}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {model && model.mistakes.length > 0 && (
                <p className="mt-4 text-sm text-muted">
                  On held-out photos the model most often read it as{" "}
                  {model.mistakes.map((m, n) => (
                    <span key={m.label}>
                      {n > 0 && (n === model.mistakes.length - 1 ? " and " : ", ")}
                      <span className="text-text">{signInfo(m.label)?.name}</span> ({(m.share * 100).toFixed(1)}%)
                    </span>
                  ))}
                  .
                </p>
              )}
            </section>
          )}

          <section className="surface p-6">
            <h2 className="font-medium">Your practice</h2>
            {st && st.attempts > 0 ? (
              <>
                <dl className="mt-3 grid grid-cols-3 gap-3">
                  <div>
                    <dt className="text-xs text-faint">Attempts</dt>
                    <dd className="num font-display text-2xl">{st.attempts}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-faint">Accuracy</dt>
                    <dd className={cn("num font-display text-2xl", isLearned(st) ? "text-emerald" : needsWork(st) ? "text-coral" : "")}>{Math.round(st.accuracy * 100)}%</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-faint">Median time</dt>
                    <dd className="num font-display text-2xl">{st.medianMs ? `${(st.medianMs / 1000).toFixed(1)}s` : "–"}</dd>
                  </div>
                </dl>
                {myMistakes.length > 0 && <p className="mt-3 text-sm text-muted">When it went wrong, it was read as {myMistakes.map(([l, n]) => `${signInfo(l)?.name} (${n}×)`).join(", ")}.</p>}
              </>
            ) : (
              <p className="mt-2 text-sm text-muted">{info.kind === "letter" ? "You haven't practised this letter yet." : "Try it in Spell mode."}</p>
            )}
            <div className="mt-5 flex flex-wrap gap-2">
              {info.kind === "letter" && (
                <ButtonLink href={`/practice?letters=${info.id}`} variant="primary" size="sm">
                  <Target size={15} /> Practise {info.name}
                </ButtonLink>
              )}
              <ButtonLink href="/live" size="sm">
                <Camera size={15} /> Try it live
              </ButtonLink>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
