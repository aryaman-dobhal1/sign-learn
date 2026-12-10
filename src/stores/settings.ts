"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface Settings {
  /** How long a sign must be held before Spell/Practice accept it (ms). */
  holdMs: number;
  /** Minimum averaged tree-vote share to recognise a sign (0–1). */
  threshold: number;
  /** Prediction smoothing (0 = raw frames, 0.9 = very smooth). */
  smoothing: number;
  sound: boolean;
  /** Show the camera like a mirror (recognition is unaffected). */
  mirror: boolean;
  /** Show technical readouts (FPS, timings, landmark count). */
  advanced: boolean;
  /** "system" follows the OS; "reduce" always reduces motion. */
  motion: "system" | "reduce";
  cameraId: string | null;
  difficulty: "beginner" | "intermediate" | "advanced";
}

export const DEFAULT_SETTINGS: Settings = {
  holdMs: 600,
  threshold: 0.45,
  smoothing: 0.55,
  sound: true,
  mirror: true,
  advanced: false,
  motion: "system",
  cameraId: null,
  difficulty: "beginner",
};

interface SettingsStore extends Settings {
  set: (patch: Partial<Settings>) => void;
  reset: () => void;
}

export const useSettings = create<SettingsStore>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      set: (patch) => set(patch),
      reset: () => set(DEFAULT_SETTINGS),
    }),
    { name: "sign-learn:settings", version: 1 },
  ),
);
