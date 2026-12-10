// MediaPipe Hand Landmarker, loaded from this site (no third-party CDN), so
// the only network traffic is the one-time download of the model files.

import type { HandLandmarker } from "@mediapipe/tasks-vision";

export const WASM_PATH = "/mediapipe";
export const HAND_MODEL_URL = "/models/hand_landmarker.task";

/**
 * True when WebGL is emulated in software (SwiftShader, llvmpipe, a blocklisted
 * GPU or a VM). There MediaPipe's CPU path is several times faster than its
 * "GPU" path, which would run on the same CPU through the emulator.
 */
export function softwareWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    if (!gl) return true;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(renderer);
  } catch {
    return true;
  }
}

let loading: Promise<{ landmarker: HandLandmarker; delegate: "GPU" | "CPU" }> | null = null;

export function loadLandmarker() {
  loading ??= (async () => {
    const { FilesetResolver, HandLandmarker } = await import("@mediapipe/tasks-vision");
    const fileset = await FilesetResolver.forVisionTasks(WASM_PATH);
    const options = (delegate: "GPU" | "CPU") => ({
      baseOptions: { modelAssetPath: HAND_MODEL_URL, delegate },
      runningMode: "VIDEO" as const,
      numHands: 1,
      // Same confidence levels as the original Python hand tracker.
      minHandDetectionConfidence: 0.7,
      minHandPresenceConfidence: 0.7,
      minTrackingConfidence: 0.7,
    });
    if (softwareWebGL()) return { landmarker: await HandLandmarker.createFromOptions(fileset, options("CPU")), delegate: "CPU" as const };
    try {
      return { landmarker: await HandLandmarker.createFromOptions(fileset, options("GPU")), delegate: "GPU" as const };
    } catch {
      return { landmarker: await HandLandmarker.createFromOptions(fileset, options("CPU")), delegate: "CPU" as const };
    }
  })().catch((error) => {
    loading = null;
    throw error;
  });
  return loading;
}
