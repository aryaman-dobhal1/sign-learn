"use client";

import { useEffect } from "react";
import { MotionConfig } from "motion/react";
import { useSettings } from "@/stores/settings";

/** Mirrors the "reduce motion" setting onto <html> so CSS can honour it too. */
export function MotionPreference() {
  const motion = useSettings((s) => s.motion);
  useEffect(() => {
    if (motion === "reduce") document.documentElement.dataset.motion = "reduce";
    else delete document.documentElement.dataset.motion;
  }, [motion]);
  return null;
}

/** Motion for React follows the OS setting, or the in-app override. */
export function AppMotionConfig({ children }: { children: React.ReactNode }) {
  const motion = useSettings((s) => s.motion);
  return <MotionConfig reducedMotion={motion === "reduce" ? "always" : "user"}>{children}</MotionConfig>;
}
