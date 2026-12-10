"use client";

import { useEffect, useState } from "react";

export interface Reference {
  /** Training photo this pose comes from (dataset path). */
  file: string;
  /** Normalised image landmarks (wrist at origin, palm-size units, y down). */
  image: number[];
  /** MediaPipe world landmarks in metres, hand-centred (y down). */
  world: number[];
  /** Average distance of this sign's photos from its mean pose. */
  spread: number;
}

export interface References {
  featureVersion: number;
  trainingHand: "Left" | "Right";
  references: Record<string, Reference>;
}

let cache: Promise<References> | null = null;

export function loadReferences() {
  cache ??= fetch("/models/asl-references.json")
    .then((r) => {
      if (!r.ok) throw new Error("Reference hand shapes could not be loaded.");
      return r.json() as Promise<References>;
    })
    .catch((e) => {
      cache = null;
      throw e;
    });
  return cache;
}

export function useReferences() {
  const [data, setData] = useState<References | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    loadReferences().then(
      (d) => live && setData(d),
      (e: Error) => live && setError(e.message),
    );
    return () => {
      live = false;
    };
  }, []);
  return { data, error };
}
