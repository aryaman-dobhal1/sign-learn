import { HAND_BONES } from "@/lib/hand";
import { cn } from "@/lib/cn";

// An open hand ("B"-like, thumb out) as 21 points on a 32×32 grid.
const P: [number, number][] = [
  [16, 29],
  [11.5, 25.5], [8.8, 22.2], [7, 19], [5.6, 16.2],
  [12.4, 18], [11.8, 13], [11.4, 9.6], [11.1, 6.4],
  [15.6, 17.4], [15.6, 11.8], [15.6, 8], [15.6, 4.6],
  [18.8, 18], [19.4, 12.8], [19.8, 9.4], [20.1, 6.4],
  [21.6, 19.6], [23.2, 16], [24.2, 13.6], [25, 11.4],
];

export function Logo({ className, withWord = true }: { className?: string; withWord?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <svg viewBox="0 0 32 32" className="size-7 shrink-0" aria-hidden="true">
        {HAND_BONES.map(([a, b]) => (
          <line key={`${a}-${b}`} x1={P[a][0]} y1={P[a][1]} x2={P[b][0]} y2={P[b][1]} stroke="var(--violet-soft)" strokeWidth="1.1" strokeLinecap="round" />
        ))}
        {P.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={i === 0 ? 1.6 : [4, 8, 12, 16, 20].includes(i) ? 1.35 : 0.9} fill={i === 0 || [4, 8, 12, 16, 20].includes(i) ? "var(--cyan)" : "#e9fbff"} />
        ))}
      </svg>
      {withWord && <span className="font-display text-[0.95rem] font-medium tracking-[0.02em]">SIGN-LEARN</span>}
    </span>
  );
}
