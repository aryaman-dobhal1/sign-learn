"use client";

import { RotateCcw } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Range, Toggle } from "@/components/ui/controls";
import { play } from "@/lib/sound";
import { useSettings } from "@/stores/settings";

export function SettingsView() {
  const s = useSettings();

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-display text-3xl font-medium tracking-tight">Settings</h1>
      <p className="mt-1.5 text-muted">Saved in this browser. None of them change the model, only how its readings are used.</p>

      <section className="surface mt-6 px-6 py-2">
        <h2 className="pt-4 font-medium">Recognition</h2>
        <div className="divide-y divide-line">
          <Field title="Sensitivity" hint={`A sign is recognised when at least ${Math.round(s.threshold * 100)}% of the model's trees agree, averaged over recent frames. Higher sensitivity reacts sooner but makes more mistakes.`}>
            <Range label="Sensitivity" value={1 - s.threshold} onChange={(v) => s.set({ threshold: Math.round((1 - v) * 100) / 100 })} min={0.2} max={0.8} step={0.01} />
          </Field>
          <Field title="Smoothing" hint="How much each reading is averaged with the frames before it. More smoothing is steadier but slower to change.">
            <Range label="Smoothing" value={s.smoothing} onChange={(v) => s.set({ smoothing: v })} min={0} max={0.9} step={0.05} />
          </Field>
          <Field title="Hold time" hint={`How long a sign is held before Spell and Practice accept it: ${(s.holdMs / 1000).toFixed(2)} s.`}>
            <Range label="Hold time" value={s.holdMs} onChange={(v) => s.set({ holdMs: v })} min={250} max={1500} step={50} />
          </Field>
        </div>
      </section>

      <section className="surface mt-4 px-6 py-2">
        <h2 className="pt-4 font-medium">Display and sound</h2>
        <div className="divide-y divide-line">
          <Field title="Mirror the camera" hint="Show the camera like a mirror. Recognition is the same either way.">
            <Toggle checked={s.mirror} onChange={(v) => s.set({ mirror: v })} label="Mirror the camera" />
          </Field>
          <Field title="Sound" hint="Short tones when a sign is accepted, correct or missed.">
            <Toggle
              checked={s.sound}
              onChange={(v) => {
                s.set({ sound: v });
                if (v) setTimeout(() => play("correct"), 50);
              }}
              label="Sound"
            />
          </Field>
          <Field title="Reduce motion" hint="Turns off camera effects, 3D animation and transitions. Your system setting is always respected.">
            <Toggle checked={s.motion === "reduce"} onChange={(v) => s.set({ motion: v ? "reduce" : "system" })} label="Reduce motion" />
          </Field>
          <Field title="Technical details" hint="Show frame rate, model timings and landmark counts in Live.">
            <Toggle checked={s.advanced} onChange={(v) => s.set({ advanced: v })} label="Technical details" />
          </Field>
        </div>
      </section>

      <section className="surface mt-4 p-6">
        <h2 className="font-medium">Privacy</h2>
        <p className="mt-2 text-sm text-muted">
          The camera image is processed inside this browser tab. No video, images or hand landmarks are sent anywhere. Practice results are stored in this browser&apos;s IndexedDB, and you can export or delete them on the{" "}
          <Link href="/progress" className="text-cyan hover:underline">
            Progress
          </Link>{" "}
          page.
        </p>
      </section>

      <div className="mt-5">
        <Button
          variant="ghost"
          onClick={() => {
            s.reset();
            toast.success("Settings restored to defaults");
          }}
        >
          <RotateCcw size={15} /> Restore defaults
        </Button>
      </div>
    </div>
  );
}
