"use client";

// Small synthesised sounds (Web Audio). No audio files, nothing autoplays:
// sounds only follow something the user did, and respect the mute setting.

import { useSettings } from "@/stores/settings";

let ctx: AudioContext | null = null;

function tone(freq: number, start: number, duration: number, gain = 0.06, type: OscillatorType = "sine") {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.setValueAtTime(0, ctx.currentTime + start);
  g.gain.linearRampToValueAtTime(gain, ctx.currentTime + start + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + duration);
  osc.connect(g).connect(ctx.destination);
  osc.start(ctx.currentTime + start);
  osc.stop(ctx.currentTime + start + duration + 0.02);
}

export type Cue = "letter" | "correct" | "miss" | "achievement" | "complete";

export function play(cue: Cue) {
  if (!useSettings.getState().sound || typeof window === "undefined") return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
  } catch {
    return;
  }
  switch (cue) {
    case "letter":
      tone(880, 0, 0.09, 0.035);
      break;
    case "correct":
      tone(660, 0, 0.12);
      tone(990, 0.07, 0.18);
      break;
    case "miss":
      tone(330, 0, 0.16, 0.04, "triangle");
      break;
    case "achievement":
      [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.08, 0.25, 0.05));
      break;
    case "complete":
      [784, 988, 1175].forEach((f, i) => tone(f, i * 0.06, 0.22, 0.05));
      break;
  }
}
