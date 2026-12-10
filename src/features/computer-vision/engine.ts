// The live recognition loop: camera → MediaPipe → classifier → stabiliser.
//
// It runs outside React. Per-frame consumers (the overlay canvas, the hold
// gates) subscribe with onFrame(); React reads a throttled snapshot through
// useSyncExternalStore. Frames are processed in memory and never stored or
// sent anywhere.

import type { HandLandmarker } from "@mediapipe/tasks-vision";
import { type Classification, type Classifier, loadClassifier } from "../model-inference/classifier";
import { EMPTY_READING, type Reading, Stabilizer, type StabilizerOptions } from "../recognition/stabilizer";
import { loadLandmarker } from "./landmarker";

export type EngineStatus = "idle" | "starting" | "loading" | "running" | "paused" | "error";

export type EngineErrorKind = "unsupported" | "denied" | "no-camera" | "in-use" | "disconnected" | "model" | "unknown";

export interface EngineError {
  kind: EngineErrorKind;
  message: string;
}

export interface FrameResult {
  time: number;
  /** Flat 63-number MediaPipe image landmarks (0–1), or null without a hand. */
  landmarks: Float32Array | null;
  handedness: string | null;
  classification: Classification | null;
  reading: Reading;
}

export interface EngineSnapshot {
  status: EngineStatus;
  error: EngineError | null;
  loadingStep: "camera" | "hand model" | "letter model" | null;
  devices: MediaDeviceInfo[];
  deviceId: string | null;
  resolution: { width: number; height: number } | null;
  delegate: "GPU" | "CPU" | null;
  fps: number;
  detectMs: number;
  classifyMs: number;
  reading: Reading;
  handedness: string | null;
  landmarkCount: number;
}

const INITIAL: EngineSnapshot = {
  status: "idle",
  error: null,
  loadingStep: null,
  devices: [],
  deviceId: null,
  resolution: null,
  delegate: null,
  fps: 0,
  detectMs: 0,
  classifyMs: 0,
  reading: EMPTY_READING,
  handedness: null,
  landmarkCount: 0,
};

type Listener = () => void;
type FrameListener = (frame: FrameResult) => void;

export class VisionEngine {
  private snapshot: EngineSnapshot = INITIAL;
  private listeners = new Set<Listener>();
  private frameListeners = new Set<FrameListener>();
  private video: HTMLVideoElement | null = null;
  private stream: MediaStream | null = null;
  private landmarker: HandLandmarker | null = null;
  private classifier: Classifier | null = null;
  private stabilizer: Stabilizer;
  private raf = 0;
  private lastVideoTime = -1;
  private lastPublish = 0;
  private frameTimes: number[] = [];
  private landmarks = new Float32Array(63);
  private startToken = 0;
  private onDeviceChange = () => void this.refreshDevices();

  constructor(stabilizer: StabilizerOptions) {
    this.stabilizer = new Stabilizer(stabilizer);
  }

  // ---------- subscriptions ----------
  subscribe = (listener: Listener) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  getSnapshot = () => this.snapshot;
  getServerSnapshot = () => INITIAL;

  onFrame(listener: FrameListener) {
    this.frameListeners.add(listener);
    return () => {
      this.frameListeners.delete(listener);
    };
  }

  setStabilizer(options: StabilizerOptions) {
    this.stabilizer.options = options;
  }

  private set(patch: Partial<EngineSnapshot>) {
    this.snapshot = { ...this.snapshot, ...patch };
    this.listeners.forEach((l) => l());
  }

  // ---------- lifecycle ----------
  attach(video: HTMLVideoElement | null) {
    this.video = video;
    if (video && this.stream) {
      video.srcObject = this.stream;
      void video.play().catch(() => {});
    }
  }

  async start(deviceId?: string | null) {
    const token = ++this.startToken;
    this.stopStream();
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      return this.fail("unsupported", "This browser can't open a camera. Try a recent Chrome, Edge, Firefox or Safari.");
    }
    if (!window.isSecureContext) {
      return this.fail("unsupported", "Camera access needs a secure (https) page.");
    }
    this.set({ status: "starting", error: null, loadingStep: "camera" });
    const models = Promise.all([
      loadLandmarker().then((l) => {
        if (token === this.startToken) this.set({ loadingStep: this.stream ? "letter model" : this.snapshot.loadingStep });
        return l;
      }),
      loadClassifier(),
    ]);
    models.catch(() => {}); // handled below

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: deviceId
          ? { deviceId: { exact: deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
          : { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
    } catch (error) {
      if (token !== this.startToken) return;
      const name = (error as DOMException)?.name;
      if (name === "NotAllowedError" || name === "SecurityError") return this.fail("denied", "Camera access was blocked.");
      if (name === "NotFoundError" || name === "OverconstrainedError") return this.fail("no-camera", "No camera was found.");
      if (name === "NotReadableError" || name === "AbortError") return this.fail("in-use", "The camera is being used by another app, or could not start.");
      return this.fail("unknown", (error as Error)?.message || "The camera could not start.");
    }
    if (token !== this.startToken) return this.stopStream();

    const track = this.stream.getVideoTracks()[0];
    track.addEventListener("ended", () => {
      if (this.snapshot.status === "running" || this.snapshot.status === "paused") this.fail("disconnected", "The camera was disconnected.");
    });
    const settings = track.getSettings();
    this.attach(this.video);
    navigator.mediaDevices.addEventListener?.("devicechange", this.onDeviceChange);
    void this.refreshDevices(settings.deviceId ?? null);
    this.set({ status: "loading", loadingStep: "hand model", deviceId: settings.deviceId ?? null });

    try {
      const [{ landmarker, delegate }, classifier] = await models;
      if (token !== this.startToken) return;
      this.landmarker = landmarker;
      this.classifier = classifier;
      this.set({ delegate });
    } catch (error) {
      if (token !== this.startToken) return;
      return this.fail("model", (error as Error)?.message || "The recognition models could not be loaded.");
    }

    this.stabilizer.reset();
    this.lastVideoTime = -1;
    this.set({ status: "running", loadingStep: null });
    this.loop();
  }

  pause() {
    if (this.snapshot.status !== "running") return;
    cancelAnimationFrame(this.raf);
    this.video?.pause();
    this.set({ status: "paused" });
  }

  resume() {
    if (this.snapshot.status !== "paused") return;
    void this.video?.play();
    this.set({ status: "running" });
    this.loop();
  }

  /** Stop the camera completely (light goes off) and forget the stream. */
  stop() {
    this.startToken++;
    this.stopStream();
    navigator.mediaDevices?.removeEventListener?.("devicechange", this.onDeviceChange);
    this.stabilizer.reset();
    this.set({ ...INITIAL, devices: this.snapshot.devices });
  }

  private stopStream() {
    cancelAnimationFrame(this.raf);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    if (this.video) this.video.srcObject = null;
  }

  private fail(kind: EngineErrorKind, message: string) {
    this.stopStream();
    this.set({ status: "error", error: { kind, message }, loadingStep: null });
  }

  private async refreshDevices(current?: string | null) {
    try {
      const devices = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput");
      this.set({ devices, ...(current !== undefined ? { deviceId: current } : {}) });
    } catch {
      /* listing devices is optional */
    }
  }

  // ---------- per-frame work ----------
  private loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    const video = this.video;
    if (!video || !this.landmarker || !this.classifier || video.readyState < 2) return;
    if (video.currentTime === this.lastVideoTime) return; // no new frame yet
    this.lastVideoTime = video.currentTime;

    const now = performance.now();
    const t0 = now;
    let result;
    try {
      result = this.landmarker.detectForVideo(video, now);
    } catch {
      return; // a dropped frame; the next one will try again
    }
    const detectMs = performance.now() - t0;

    let landmarks: Float32Array | null = null;
    let handedness: string | null = null;
    let classification: Classification | null = null;
    if (result.landmarks.length) {
      const lm = result.landmarks[0];
      for (let i = 0; i < 21; i++) {
        this.landmarks[i * 3] = lm[i].x;
        this.landmarks[i * 3 + 1] = lm[i].y;
        this.landmarks[i * 3 + 2] = lm[i].z;
      }
      landmarks = this.landmarks;
      handedness = result.handedness[0]?.[0]?.categoryName ?? this.classifier.trainingHand;
      classification = this.classifier.classify(landmarks, handedness, video.videoWidth / video.videoHeight);
    }
    const reading = this.stabilizer.push(now, classification?.scores ?? null, this.classifier.labels);
    const frame: FrameResult = { time: now, landmarks, handedness, classification, reading };
    this.frameListeners.forEach((l) => l(frame));

    this.frameTimes.push(now);
    while (this.frameTimes.length && now - this.frameTimes[0] > 1000) this.frameTimes.shift();
    if (now - this.lastPublish > 50) {
      this.lastPublish = now;
      this.set({
        fps: this.frameTimes.length,
        detectMs,
        classifyMs: classification?.ms ?? 0,
        reading,
        handedness,
        landmarkCount: landmarks ? 21 : 0,
        resolution: { width: video.videoWidth, height: video.videoHeight },
      });
    }
  };
}
