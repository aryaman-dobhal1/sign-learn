"use client";

import { useEffect, useState } from "react";

/** Held-out results written by the training script (scripts/train/train.ts). */
export interface ModelMetrics {
  trainedAt: string;
  samples: number;
  trainSamples: number;
  trees: number;
  trainingHand: "Left" | "Right";
  comparison: Record<"raw" | "normalized", { randomSplit: number; laterFrames: number; handMovedInFrame: number }>;
  final: { randomSplit: number; laterFrames: number; meanTopScore: number };
  perClass: { label: string; samples: number; recall: number; mistakes: { label: string; share: number }[] }[];
}

let cache: Promise<ModelMetrics> | null = null;

export function loadMetrics() {
  cache ??= fetch("/models/asl-forest.metrics.json")
    .then((r) => {
      if (!r.ok) throw new Error("Model metrics could not be loaded.");
      return r.json() as Promise<ModelMetrics>;
    })
    .catch((e) => {
      cache = null;
      throw e;
    });
  return cache;
}

export function useMetrics() {
  const [data, setData] = useState<ModelMetrics | null>(null);
  useEffect(() => {
    let live = true;
    loadMetrics().then(
      (d) => live && setData(d),
      () => {},
    );
    return () => {
      live = false;
    };
  }, []);
  return data;
}
