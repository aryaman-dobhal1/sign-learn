"use client";

import { useEffect, useSyncExternalStore } from "react";
import { type FrameResult, VisionEngine } from "@/features/computer-vision/engine";
import { useSettings } from "@/stores/settings";

let engine: VisionEngine | null = null;

/** One engine for the whole app; the camera itself stops when a page unmounts. */
export function getEngine() {
  const { smoothing, threshold } = useSettings.getState();
  engine ??= new VisionEngine({ smoothing, threshold, dropoutMs: 350 });
  return engine;
}

/** Start/stop the camera with the component, and follow the settings. */
export function useVision() {
  const e = getEngine();
  const snapshot = useSyncExternalStore(e.subscribe, e.getSnapshot, e.getServerSnapshot);
  const smoothing = useSettings((s) => s.smoothing);
  const threshold = useSettings((s) => s.threshold);

  useEffect(() => {
    e.setStabilizer({ smoothing, threshold, dropoutMs: 350 });
  }, [e, smoothing, threshold]);

  // Leaving the page always turns the camera off.
  useEffect(() => () => e.stop(), [e]);

  // Hiding the tab turns the camera off entirely (its light goes out).
  useEffect(() => {
    const onHide = () => {
      if (document.hidden) e.stop();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [e]);

  return { engine: e, snapshot };
}

/** Run a callback on every processed frame (no React re-render). */
export function useFrame(callback: (frame: FrameResult) => void) {
  useEffect(() => getEngine().onFrame(callback), [callback]);
}
