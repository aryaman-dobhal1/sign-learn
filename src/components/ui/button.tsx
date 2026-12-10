import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

const base =
  "relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-full font-medium transition-[background-color,border-color,color,transform,box-shadow] duration-200 ease-[var(--ease-out)] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40";

const variants: Record<Variant, string> = {
  primary:
    "bg-text text-ink-0 shadow-[0_0_0_1px_rgb(255_255_255/0.2),0_10px_30px_-10px_rgb(124_92_255/0.6)] hover:bg-white hover:shadow-[0_0_0_1px_rgb(255_255_255/0.3),0_12px_36px_-8px_rgb(124_92_255/0.8)]",
  secondary: "border border-line-strong bg-white/[0.03] text-text hover:border-violet/60 hover:bg-violet/10",
  ghost: "text-muted hover:bg-white/[0.06] hover:text-text",
  danger: "border border-coral/40 text-coral hover:bg-coral/10",
};

const sizes: Record<Size, string> = {
  sm: "h-8 px-3.5 text-sm",
  md: "h-10 px-5 text-sm",
  lg: "h-13 px-7 text-base",
};

interface Common {
  variant?: Variant;
  size?: Size;
  className?: string;
  children: ReactNode;
}

export function Button({ variant = "secondary", size = "md", className, ...props }: Common & ComponentProps<"button">) {
  return <button type="button" className={cn(base, variants[variant], sizes[size], className)} {...props} />;
}

export function ButtonLink({ variant = "secondary", size = "md", className, ...props }: Common & ComponentProps<typeof Link>) {
  return <Link className={cn(base, variants[variant], sizes[size], className)} {...props} />;
}

export function IconButton({ label, className, ...props }: { label: string } & ComponentProps<"button">) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        "inline-grid size-9 place-items-center rounded-full text-muted transition-colors hover:bg-white/[0.07] hover:text-text disabled:opacity-40",
        className,
      )}
      {...props}
    />
  );
}
