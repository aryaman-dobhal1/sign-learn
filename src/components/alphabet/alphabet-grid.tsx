"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { HandFigure } from "@/components/hand-visualization/hand-figure";
import { useReferences } from "@/components/hand-visualization/references";
import { LETTER_IDS, SIGNS, signSlug } from "@/features/model-inference/labels";
import { isLearned, letterStats, needsWork } from "@/features/learning-analytics/stats";
import { useHistory } from "@/hooks/use-history";
import { cn } from "@/lib/cn";

type Filter = "all" | "letters" | "motion" | "controls" | "learned" | "work" | "new";
type Sort = "alpha" | "difficulty" | "accuracy";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "letters", label: "Letters" },
  { id: "motion", label: "Motion (J, Z)" },
  { id: "controls", label: "Space and delete" },
  { id: "learned", label: "Learned" },
  { id: "work", label: "Needs work" },
  { id: "new", label: "Not tried" },
];

export function AlphabetGrid() {
  const { data: refs } = useReferences();
  const history = useHistory();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("alpha");
  const grid = useRef<HTMLUListElement>(null);

  const stats = useMemo(() => letterStats(history?.attempts ?? [], [...LETTER_IDS, "space", "del"]), [history]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = SIGNS.filter((s) => {
      const st = stats[s.id];
      if (filter === "letters" && s.kind !== "letter") return false;
      if (filter === "motion" && !s.motion) return false;
      if (filter === "controls" && s.kind !== "control") return false;
      if (filter === "learned" && !isLearned(st)) return false;
      if (filter === "work" && !needsWork(st)) return false;
      if (filter === "new" && (st.attempts > 0 || s.kind !== "letter")) return false;
      if (!q) return true;
      if (q.length === 1) return s.id.toLowerCase() === q;
      return s.name.toLowerCase().includes(q) || s.shape.toLowerCase().includes(q);
    });
    if (sort === "difficulty") list.sort((a, b) => a.difficulty - b.difficulty);
    if (sort === "accuracy") list.sort((a, b) => (stats[a.id].attempts ? stats[a.id].accuracy : 2) - (stats[b.id].attempts ? stats[b.id].accuracy : 2));
    return list;
  }, [query, filter, sort, stats]);

  // Arrow keys move between cards, row by row as laid out on screen.
  const onKeyDown = (e: React.KeyboardEvent) => {
    const links = Array.from(grid.current?.querySelectorAll<HTMLAnchorElement>("a") ?? []);
    const i = links.indexOf(document.activeElement as HTMLAnchorElement);
    if (i < 0) return;
    const top = links[0].offsetTop;
    const cols = Math.max(1, links.filter((l) => l.offsetTop === top).length);
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: i + cols, ArrowUp: i - cols, Home: 0, End: links.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    links[Math.max(0, Math.min(links.length - 1, next))]?.focus();
  };

  return (
    <div>
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-3xl font-medium tracking-tight">Alphabet</h1>
          <p className="mt-1.5 max-w-xl text-muted">The 26 letters of the ASL fingerspelling alphabet, plus the two gestures this model uses for space and delete. Every shape is drawn from a real training photo.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="relative">
            <span className="sr-only">Search signs</span>
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search a letter or shape"
              className="h-10 w-60 rounded-full border border-line bg-ink-1 pl-9 pr-4 text-sm placeholder:text-faint focus:border-violet/60 focus:outline-none"
            />
          </label>
          <label className="sr-only" htmlFor="sort">
            Sort
          </label>
          <select id="sort" value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="h-10 rounded-full border border-line bg-ink-1 px-4 text-sm">
            <option value="alpha">A to Z</option>
            <option value="difficulty">Easiest first</option>
            <option value="accuracy">Weakest first</option>
          </select>
        </div>
      </div>

      <div role="group" aria-label="Filter" className="mt-5 flex flex-wrap gap-1.5">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            aria-pressed={filter === f.id}
            onClick={() => setFilter(f.id)}
            className={cn("rounded-full border px-3.5 py-1.5 text-sm transition-colors", filter === f.id ? "border-transparent bg-text text-ink-0" : "border-line text-muted hover:text-text")}
          >
            {f.label}
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <p className="mt-16 text-center text-muted">No signs match. Clear the search or pick another filter.</p>
      ) : (
        <ul ref={grid} onKeyDown={onKeyDown} className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7">
          {items.map((s) => {
            const st = stats[s.id];
            const status = isLearned(st) ? "learned" : needsWork(st) ? "work" : st.attempts ? "trying" : null;
            return (
              <li key={s.id}>
                <Link
                  href={`/alphabet/${signSlug(s.id)}`}
                  className="spotlight group flex flex-col items-center rounded-2xl border border-line bg-ink-1/60 p-3 pb-4 transition-[background-color,transform] duration-300 hover:-translate-y-0.5 hover:bg-ink-2/70"
                >
                  <HandFigure pose={refs?.references[s.id]?.image ?? null} compact animate={false} className="w-full max-w-28 opacity-80 transition-opacity group-hover:opacity-100" />
                  <span className={cn("font-display font-medium", s.kind === "control" ? "text-lg" : "text-3xl")}>{s.kind === "control" ? s.name : s.glyph}</span>
                  <span className="mt-1 flex h-4 items-center gap-1.5 text-[11px] text-faint">
                    {s.motion && <span className="text-amber">motion</span>}
                    {status && (
                      <span className={cn("flex items-center gap-1", status === "learned" ? "text-emerald" : status === "work" ? "text-coral" : "text-muted")}>
                        <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
                        {status === "learned" ? "learned" : status === "work" ? "needs work" : `${Math.round(st.accuracy * 100)}%`}
                      </span>
                    )}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-6 text-xs text-faint">Tip: use the arrow keys to move between signs.</p>
    </div>
  );
}
