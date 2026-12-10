"use client";

import * as Dialog from "@radix-ui/react-dialog";
import * as Slider from "@radix-ui/react-slider";
import * as Switch from "@radix-ui/react-switch";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <Switch.Root
      checked={checked}
      onCheckedChange={onChange}
      aria-label={label}
      className="relative h-6 w-11 shrink-0 rounded-full border border-line-strong bg-ink-3 transition-colors data-[state=checked]:border-violet data-[state=checked]:bg-violet"
    >
      <Switch.Thumb className="block size-[18px] translate-x-[2px] rounded-full bg-text shadow transition-transform duration-200 data-[state=checked]:translate-x-[22px]" />
    </Switch.Root>
  );
}

export function Range({
  value,
  onChange,
  min,
  max,
  step,
  label,
}: {
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step: number;
  label: string;
}) {
  return (
    <Slider.Root
      value={[value]}
      onValueChange={([v]) => onChange(v)}
      min={min}
      max={max}
      step={step}
      className="relative flex h-6 w-full touch-none select-none items-center"
    >
      <Slider.Track className="relative h-1 grow rounded-full bg-ink-3">
        <Slider.Range className="absolute h-full rounded-full bg-gradient-to-r from-violet to-cyan" />
      </Slider.Track>
      <Slider.Thumb aria-label={label} className="block size-4 rounded-full border-2 border-cyan bg-ink-0 shadow-[var(--glow-cyan)]" />
    </Slider.Root>
  );
}

export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
  className,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-ink-0/70 backdrop-blur-sm data-[state=open]:animate-[fade_0.2s]" />
        <Dialog.Content
          className={cn(
            "surface fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-32px)] w-[min(520px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto p-6",
            className,
          )}
        >
          <Dialog.Title className="font-display text-xl font-medium">{title}</Dialog.Title>
          {description && <Dialog.Description className="mt-2 text-sm text-muted">{description}</Dialog.Description>}
          <div className="mt-5">{children}</div>
          <Dialog.Close className="absolute right-4 top-4 grid size-8 place-items-center rounded-full text-muted hover:bg-white/10 hover:text-text" aria-label="Close">
            <X size={16} />
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** A labelled setting row. */
export function Field({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-8">
      <div className="max-w-md">
        <div className="text-sm font-medium">{title}</div>
        {hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-3 sm:w-64">{children}</div>
    </div>
  );
}
