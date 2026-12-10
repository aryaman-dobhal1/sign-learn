"use client";

import { Camera, CameraOff, Loader2, Maximize2, Minimize2, Pause, Play, RefreshCw, ShieldCheck, VideoOff } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import type { EngineSnapshot, FrameResult, VisionEngine } from "@/features/computer-vision/engine";
import { useFrame } from "@/hooks/use-vision";
import { cn } from "@/lib/cn";
import { useSettings } from "@/stores/settings";
import { Button, IconButton } from "../ui/button";
import { drawHand } from "./draw-hand";

interface Props {
  engine: VisionEngine;
  snapshot: EngineSnapshot;
  /** Overlays shown on top of the running camera (readouts, targets). */
  children?: ReactNode;
  /** Optional colour for the bones, e.g. emerald when a sign is accepted. */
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

  const draw = useCallback(
    (frame: FrameResult) => {
      const c = canvas.current;
      const v = video.current;
      const ctx = c?.getContext("2d");
      if (!c || !v || !ctx) return;
      const dpr = c.width / (c.clientWidth || 1);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, c.width, c.height);
      if (!frame.landmarks || !v.videoWidth) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawHand(ctx, frame.landmarks, { width: c.clientWidth, height: c.clientHeight, videoWidth: v.videoWidth, videoHeight: v.videoHeight }, {
        time: frame.time,
        accent: accentRef?.current ?? undefined,
      });
    },
    [accentRef],
  );
  useFrame(draw);

  // Clear the overlay when not running.
  useEffect(() => {
    if (snapshot.status !== "running") canvas.current?.getContext("2d")?.clearRect(0, 0, canvas.current.width, canvas.current.height);
  }, [snapshot.status]);

  const start = () => void engine.start(cameraId);
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void wrap.current?.requestFullscreen?.();
  };

  const live = snapshot.status === "running" || snapshot.status === "paused";

  return (
    <div
      ref={wrap}
      className={cn("grain relative isolate overflow-hidden rounded-[var(--radius-lg)] border border-line bg-ink-1", fullscreen && "rounded-none", className)}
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
