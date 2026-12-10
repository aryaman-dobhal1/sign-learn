"use client";

import { Camera, CameraOff, Loader2, Maximize2, Minimize2, Pause, Play, RefreshCw, ShieldCheck, VideoOff } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import type { EngineSnapshot, FrameResult, VisionEngine } from "@/features/computer-vision/engine";
import { useFrame } from "@/hooks/use-vision";
import { cn } from "@/lib/cn";
import { useSettings } from "@/stores/settings";
import { Button, IconButton } from "../ui/button";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { drawHandPoints, project } from "./draw-hand";

interface Props {
  engine: VisionEngine;
  snapshot: EngineSnapshot;
  /** Overlays shown on top of the running camera (readouts, targets). */
  children?: ReactNode;
  /** Set to a value to flash the skeleton emerald (e.g. when a sign is accepted). */
  accentRef?: React.RefObject<string | null>;
  className?: string;
  startLabel?: string;
}

export function CameraStage({ engine, snapshot, children, accentRef, className, startLabel = "Turn on camera" }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const mirror = useSettings((s) => s.mirror);
  const cameraId = useSettings((s) => s.cameraId);
  const setSettings = useSettings((s) => s.set);
  const [fullscreen, setFullscreen] = useState(false);
  const reduced = useReducedMotion();
  // Latest detection; the render loop eases the drawn hand towards it.
  const target = useRef<Float32Array | null>(null);

  useEffect(() => {
    engine.attach(video.current);
    return () => engine.attach(null);
  }, [engine]);

  // Keep the canvas at the stage's device-pixel size.
  useEffect(() => {
    const el = wrap.current;
    const c = canvas.current;
    if (!el || !c) return;
    const ro = new ResizeObserver(() => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      c.width = Math.round(el.clientWidth * dpr);
      c.height = Math.round(el.clientHeight * dpr);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === wrap.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  // Detection runs at camera rate; drawing runs at display rate.
  const onFrame = useCallback((frame: FrameResult) => {
    if (frame.landmarks) {
      target.current ??= new Float32Array(63);
      target.current.set(Array.from(frame.landmarks).slice(0, 63));
    } else target.current = null;
  }, []);
  useFrame(onFrame);

  const running = snapshot.status === "running" || snapshot.status === "paused";
  useEffect(() => {
    const c = canvas.current;
    const v = video.current;
    const ctx = c?.getContext("2d");
    if (!running || !c || !v || !ctx) {
      if (c && ctx) ctx.clearRect(0, 0, c.width, c.height);
      return;
    }
    const shown = new Float32Array(63);
    let has = false;
    let alpha = 0;
    let flash = 0;
    let last = performance.now();
    let raf = 0;
    const pts: [number, number][] = Array.from({ length: 21 }, () => [0, 0]);
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const goal = target.current;
      // Ease towards the newest landmarks (about 35 ms to close most of the gap).
      const k = reduced ? 1 : 1 - Math.exp(-dt * 30);
      if (goal) {
        if (!has) shown.set(goal);
        else for (let i = 0; i < 63; i++) shown[i] += (goal[i] - shown[i]) * k;
        has = true;
      }
      alpha += ((goal ? 1 : 0) - alpha) * (reduced ? 1 : 1 - Math.exp(-dt * 14));
      flash += ((accentRef?.current ? 1 : 0) - flash) * (reduced ? 1 : 1 - Math.exp(-dt * 18));
      const dpr = c.width / (c.clientWidth || 1);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, c.width, c.height);
      if (!has || alpha < 0.02 || !v.videoWidth) {
        if (!goal) has = alpha >= 0.02 && has;
        return;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const map = project({ width: c.clientWidth, height: c.clientHeight, videoWidth: v.videoWidth, videoHeight: v.videoHeight });
      for (let i = 0; i < 21; i++) {
        const [x, y] = map(shown[i * 3], shown[i * 3 + 1]);
        pts[i][0] = x;
        pts[i][1] = y;
      }
      drawHandPoints(ctx, pts, { time: now, alpha, flash, still: reduced });
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [running, reduced, accentRef]);

  const start = () => void engine.start(cameraId);
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void wrap.current?.requestFullscreen?.();
  };

  const live = running;
  const tracking = snapshot.status === "running" && snapshot.reading.hand;
  // Match the stage to the camera's own shape, so nothing it tracks is cropped away.
  const res = snapshot.resolution;
  const aspect = live && res ? Math.min(16 / 9, Math.max(4 / 5, res.width / res.height)) : undefined;

  return (
    <div
      ref={wrap}
      className={cn(
        "grain relative isolate overflow-hidden rounded-[var(--radius-lg)] border bg-ink-1 transition-[border-color,box-shadow] duration-500",
        tracking ? "border-cyan/35 shadow-[0_0_0_1px_rgb(63_224_240/0.08),0_30px_80px_-30px_rgb(63_224_240/0.35)]" : "border-line shadow-[var(--shadow-lift)]",
        fullscreen && "rounded-none",
        className,
      )}
      // Keep the camera's shape but never taller than most of the screen.
      style={aspect && !fullscreen ? { aspectRatio: String(aspect), maxWidth: `calc(72vh * ${aspect})`, marginInline: "auto" } : undefined}
      aria-label="Camera"
    >
      {/* Mirroring is display-only; MediaPipe always reads the raw frame. */}
      <div className={cn("absolute inset-0", mirror && "-scale-x-100")}>
        <video ref={video} playsInline muted className={cn("absolute inset-0 size-full object-cover transition-opacity duration-500", live ? "opacity-100" : "opacity-0")} />
        <canvas ref={canvas} className="pointer-events-none absolute inset-0 size-full" aria-hidden="true" />
      </div>

      {/* Vignette and corner marks: the lab frame around the image. */}
      {live && (
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_55%,rgb(5_6_11/0.55))]" />
          {["left-4 top-4 border-l border-t", "right-4 top-4 border-r border-t", "left-4 bottom-4 border-l border-b", "right-4 bottom-4 border-r border-b"].map((c) => (
            <span key={c} className={cn("absolute size-5 border-cyan/50", c)} />
          ))}
        </div>
      )}

      {live && children}

      {snapshot.status === "paused" && (
        <div className="absolute inset-0 grid place-items-center bg-ink-0/50 backdrop-blur-sm">
          <Button variant="primary" onClick={() => engine.resume()}>
            <Play size={16} /> Resume
          </Button>
        </div>
      )}

      {!live && <StageState snapshot={snapshot} onStart={start} startLabel={startLabel} />}

      {live && (
        <div className="glass absolute right-3 top-3 z-10 flex items-center gap-0.5 rounded-full p-1">
          {snapshot.devices.length > 1 && (
            <select
              aria-label="Camera"
              className="h-9 max-w-36 truncate rounded-full bg-transparent px-3 text-sm text-muted outline-none hover:text-text"
              value={snapshot.deviceId ?? ""}
              onChange={(e) => {
                setSettings({ cameraId: e.target.value });
                void engine.start(e.target.value);
              }}
            >
              {snapshot.devices.map((d, i) => (
                <option key={d.deviceId} value={d.deviceId} className="bg-ink-1">
                  {d.label || `Camera ${i + 1}`}
                </option>
              ))}
            </select>
          )}
          {snapshot.status === "running" ? (
            <IconButton label="Pause recognition" onClick={() => engine.pause()}>
              <Pause size={16} />
            </IconButton>
          ) : (
            <IconButton label="Resume recognition" onClick={() => engine.resume()}>
              <Play size={16} />
            </IconButton>
          )}
          <IconButton label={fullscreen ? "Exit full screen" : "Full screen"} onClick={toggleFullscreen}>
            {fullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </IconButton>
          <IconButton label="Turn camera off" onClick={() => engine.stop()}>
            <CameraOff size={16} />
          </IconButton>
        </div>
      )}
    </div>
  );
}

const ERROR_HELP: Record<string, { title: string; help: string; icon: typeof VideoOff }> = {
  denied: {
    title: "Camera access is blocked",
    help: "Allow the camera for this site in your browser's address bar (the camera or lock icon), then try again.",
    icon: CameraOff,
  },
  "no-camera": { title: "No camera found", help: "Connect a webcam, or open this page on a phone or laptop with a camera.", icon: VideoOff },
  "in-use": { title: "The camera is busy", help: "Another app or tab may be using it. Close it, then try again.", icon: VideoOff },
  disconnected: { title: "The camera was disconnected", help: "Plug it back in or pick another camera, then try again.", icon: VideoOff },
  unsupported: { title: "This browser can't use the camera here", help: "Use a recent version of Chrome, Edge, Firefox or Safari.", icon: VideoOff },
  model: { title: "The recognition model didn't load", help: "Check your connection and try again. It downloads once, then works from cache.", icon: RefreshCw },
  unknown: { title: "The camera couldn't start", help: "Try again, or reload the page.", icon: VideoOff },
};

function StageState({ snapshot, onStart, startLabel }: { snapshot: EngineSnapshot; onStart: () => void; startLabel: string }) {
  if (snapshot.status === "starting" || snapshot.status === "loading") {
    const steps = [
      { id: "camera", label: "Opening your camera" },
      { id: "hand model", label: "Loading the hand tracker" },
      { id: "letter model", label: "Loading the letter model" },
    ];
    const current = steps.findIndex((s) => s.id === snapshot.loadingStep);
    return (
      <div className="absolute inset-0 grid place-items-center p-6" role="status" aria-live="polite">
        <div className="w-full max-w-xs">
          <Loader2 className="mx-auto mb-5 animate-spin text-cyan" size={28} />
          <ol className="space-y-2.5">
            {steps.map((s, i) => (
              <li key={s.id} className={cn("flex items-center gap-3 text-sm transition-colors", i < current ? "text-faint" : i === current ? "text-text" : "text-faint/60")}>
                <span className={cn("size-1.5 rounded-full", i < current ? "bg-emerald" : i === current ? "bg-cyan shadow-[var(--glow-cyan)]" : "bg-faint/40")} />
                {s.label}
                {i < current && <span className="sr-only">(done)</span>}
              </li>
            ))}
          </ol>
          <p className="mt-5 text-xs text-faint">The first visit downloads about 10 MB of models. After that they load from your browser&apos;s cache.</p>
        </div>
      </div>
    );
  }

  if (snapshot.status === "error" && snapshot.error) {
    const e = ERROR_HELP[snapshot.error.kind] ?? ERROR_HELP.unknown;
    const Icon = e.icon;
    return (
      <div className="absolute inset-0 grid place-items-center p-6 text-center" role="alert">
        <div className="max-w-sm">
          <span className="mx-auto grid size-12 place-items-center rounded-full border border-coral/30 bg-coral/10 text-coral">
            <Icon size={20} />
          </span>
          <h2 className="mt-4 font-display text-lg font-medium">{e.title}</h2>
          <p className="mt-2 text-sm text-muted">{e.help}</p>
          {snapshot.error.kind !== "unsupported" && (
            <Button variant="primary" className="mt-5" onClick={onStart}>
              <RefreshCw size={15} /> Try again
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="grid-texture absolute inset-0 grid place-items-center p-6 text-center">
      <div className="max-w-sm">
        <span className="mx-auto grid size-14 place-items-center rounded-full border border-cyan/30 bg-cyan/10 text-cyan shadow-[var(--glow-cyan)]">
          <Camera size={22} />
        </span>
        <h2 className="mt-5 font-display text-xl font-medium">Show the camera your hand</h2>
        <p className="mt-2 text-sm text-muted">Hold one hand up, palm towards the camera, about an arm&apos;s length away, in good light.</p>
        <Button variant="primary" size="lg" className="mt-6" onClick={onStart}>
          <Camera size={17} /> {startLabel}
        </Button>
        <p className="mt-5 flex items-center justify-center gap-2 text-xs text-faint">
          <ShieldCheck size={14} className="text-emerald" /> Video stays in this browser. Nothing is uploaded or recorded.
        </p>
      </div>
    </div>
  );
}
