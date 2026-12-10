import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface Stat {
  label: string;
  value: ReactNode;
  icon?: ReactNode;
  /** Small text under the value. */
  note?: ReactNode;
  className?: string;
}

/**
 * A row of figures in one container, separated by hairlines rather than boxed
 * one by one. The hairlines are the 1px grid gap showing the line colour, so
 * they stay correct at every breakpoint.
 */
export function StatStrip({ stats, className, size = "md", cols }: { stats: Stat[]; className?: string; size?: "md" | "lg"; cols?: string }) {
  const layout = cols ?? (stats.length === 3 ? "grid-cols-3" : stats.length === 6 ? "grid-cols-2 sm:grid-cols-3 xl:grid-cols-6" : "grid-cols-2 sm:grid-cols-4");
  return (
    <dl className={cn("grid gap-px overflow-hidden rounded-2xl border border-line bg-line", layout, className)}>
      {stats.map((s) => (
        <div key={s.label} className={cn("min-w-0 bg-ink-1 px-5", size === "lg" ? "py-5" : "py-3.5", s.className)}>
          <dt className="flex items-center gap-1.5 text-xs text-faint">
            {s.icon}
            {s.label}
          </dt>
          <dd className={cn("num mt-1 truncate font-display font-medium tracking-tight", size === "lg" ? "text-3xl" : "text-2xl")}>{s.value}</dd>
          {s.note && <dd className="mt-0.5 text-xs text-faint">{s.note}</dd>}
        </div>
      ))}
    </dl>
  );
}
