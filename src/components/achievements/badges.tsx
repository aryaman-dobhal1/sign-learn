"use client";

import { Award, Compass, Crown, Flame, Hand, Lock, MessageSquareText, Sparkles, Zap } from "lucide-react";
import { ACHIEVEMENTS } from "@/features/achievements/achievements";
import { cn } from "@/lib/cn";

const ICONS: Record<string, typeof Award> = {
  "first-sign": Hand,
  "first-word": MessageSquareText,
  explorer: Compass,
  "twenty-six": Award,
  perfect: Sparkles,
  speed: Zap,
  "five-day": Flame,
  "learned-all": Crown,
};

/** Achievements as medallions: earned ones lit in amber, locked ones as quiet outlines. */
export function AchievementBadges({ unlocked, className }: { unlocked: Map<string, number>; className?: string }) {
  return (
    <ul className={cn("grid grid-cols-4 gap-x-2 gap-y-5", className)}>
      {ACHIEVEMENTS.map((a) => {
        const at = unlocked.get(a.id);
        const Icon = ICONS[a.id] ?? Award;
        return (
          <li key={a.id} className="group flex flex-col items-center text-center" title={a.description}>
            <span
              className={cn(
                "relative grid size-14 place-items-center rounded-full transition-transform duration-300 group-hover:-translate-y-0.5",
                at
                  ? "bg-[radial-gradient(circle_at_30%_25%,rgb(245_181_74/0.35),rgb(245_181_74/0.08)_70%)] text-amber shadow-[inset_0_0_0_1px_rgb(245_181_74/0.45),0_10px_30px_-12px_rgb(245_181_74/0.55)]"
                  : "text-faint shadow-[inset_0_0_0_1px_var(--line-strong)]",
              )}
            >
              {at ? <Icon size={22} strokeWidth={1.8} /> : <Lock size={16} />}
            </span>
            <span className={cn("mt-2 text-xs leading-tight", at ? "text-text" : "text-faint")}>{a.title}</span>
            <span className="sr-only">{at ? `Unlocked ${new Date(at).toLocaleDateString()}` : `Locked: ${a.description}`}</span>
          </li>
        );
      })}
    </ul>
  );
}
