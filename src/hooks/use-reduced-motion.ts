"use client";

import { useSyncExternalStore } from "react";
import { useSettings } from "@/stores/settings";

const query = "(prefers-reduced-motion: reduce)";

function subscribe(cb: () => void) {
  const m = window.matchMedia(query);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
}

/** True when the OS asks for less motion, or the user chose it in Settings. */
export function useReducedMotion() {
  const system = useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false);
  const setting = useSettings((s) => s.motion);
  return system || setting === "reduce";
}
