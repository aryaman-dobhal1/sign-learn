"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import * as THREE from "three";
import { HAND_BONES, isFingertip } from "@/lib/hand";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { TRACE_TIP, blendPose, demoAt, makeBlend, openPose, timeline, tracePath, type Blend, type DemoMotion, type DemoPhase } from "./demo";

export interface HandSceneHandle {
  reset: () => void;
  zoom: (factor: number) => void;
}

interface Props {
  /** 63 numbers: MediaPipe world landmarks (metres, hand-centred, y down). */
  pose: number[] | null;
  /** Let the user drag to rotate and scroll/pinch to zoom. */
  interactive?: boolean;
  /** Gentle sway and pointer parallax (hero). */
  ambient?: boolean;
  /** Animation speed multiplier for particles and sway. */
  speed?: number;
  /** Briefly pulse the hand (e.g. a repeated letter). */
  pulseKey?: number;
  /** Bones and joints only: no glow, particles or background. */
  plain?: boolean;
  /** Loop a demonstration: open hand, form the shape, hold, relax. */
  demo?: boolean;
  /** J and Z: trace this letter's path with the fingertip. */
  motion?: DemoMotion | null;
  /** Called when the demonstration moves to another step (null when not running). */
  onPhase?: (phase: DemoPhase | null) => void;
  className?: string;
  label?: string;
}

const SCALE = 22; // metres → scene units (fallback)
const FIT_RADIUS = 2.35; // scene units from the palm centre to the farthest point
const VIOLET = new THREE.Color("#7c5cff");
const LAVENDER = new THREE.Color("#c9beff");
const CYAN = new THREE.Color("#3fe0f0");
const MOTION_SCALE = 0.72; // shrink the hand for J and Z so the whole trace fits

/** A polyline as a curve, so the trace keeps Z's sharp corners. */
/** The open-hand pose for a flat landmark array, in the same units. */
function openFlat(pose: number[]) {
  const pts = Array.from({ length: 21 }, (_, i) => new THREE.Vector3(pose[i * 3], pose[i * 3 + 1], pose[i * 3 + 2]));
  const out = pts.map((v) => v.clone());
  openPose(pts, out);
  return out.flatMap((v) => [v.x, v.y, v.z]);
}

class PolyCurve extends THREE.Curve<THREE.Vector3> {
  constructor(private pts: THREE.Vector3[]) {
    super();
  }
  getPoint(t: number, out = new THREE.Vector3()) {
    const x = Math.min(1, Math.max(0, t)) * (this.pts.length - 1);
    const i = Math.min(this.pts.length - 2, Math.floor(x));
    return out.lerpVectors(this.pts[i], this.pts[i + 1], x - i);
  }
}

function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.25, "rgba(255,255,255,0.55)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function toScene(pose: number[], out: THREE.Vector3[], fitTo?: (pose: number[]) => number[]) {
  // Centre on the palm so rotation pivots naturally.
  const cx = (pose[0] + pose[27]) / 2;
  const cy = (pose[1] + pose[28]) / 2;
  const cz = (pose[2] + pose[29]) / 2;
  // Fit every pose to the same radius so no shape (e.g. sideways H) leaves the frame.
  let r = 0;
  for (const p of fitTo ? [pose, fitTo(pose)] : [pose])
    for (let i = 0; i < 21; i++) r = Math.max(r, Math.hypot(p[i * 3] - cx, p[i * 3 + 1] - cy, p[i * 3 + 2] - cz));
  const k = r > 0 ? FIT_RADIUS / r : SCALE;
  for (let i = 0; i < 21; i++) out[i].set((pose[i * 3] - cx) * k, -(pose[i * 3 + 1] - cy) * k, -(pose[i * 3 + 2] - cz) * k);
}

export const HandScene = forwardRef<HandSceneHandle, Props>(function HandScene(
  { pose, interactive = false, ambient = false, speed = 1, pulseKey = 0, plain = false, demo = false, motion = null, onPhase, className, label = "3D hand skeleton" },
  ref,
) {
  const host = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const state = useRef({
    target: Array.from({ length: 21 }, () => new THREE.Vector3()),
    current: Array.from({ length: 21 }, () => new THREE.Vector3()),
    has: false,
    rotX: -0.15,
    rotY: 0.35,
    goalX: -0.15,
    goalY: 0.35,
    zoom: 1,
    speed,
    reduced,
    pulse: 0,
    ambient,
    plain,
    demo,
    motion,
    open: Array.from({ length: 21 }, () => new THREE.Vector3()),
    goal: Array.from({ length: 21 }, () => new THREE.Vector3()),
    blend: null as Blend | null,
    tl: timeline(motion),
    cycle: 0,
    path: [] as THREE.Vector3[],
    start: new THREE.Vector3(),
    anchor: new THREE.Vector3(),
    trailDirty: true,
    phase: null as DemoPhase | null,
  });
  const phaseCb = useRef(onPhase);
  useEffect(() => {
    phaseCb.current = onPhase;
  });

  useImperativeHandle(ref, () => ({
    reset: () => {
      state.current.goalX = -0.15;
      state.current.goalY = 0.35;
      state.current.zoom = 1;
    },
    zoom: (f: number) => {
      state.current.zoom = Math.min(2.2, Math.max(0.55, state.current.zoom * f));
    },
  }));

  useEffect(() => {
    state.current.speed = speed;
    state.current.reduced = reduced;
    state.current.ambient = ambient;
    state.current.plain = plain;
    state.current.demo = demo;
  }, [speed, reduced, ambient, plain, demo]);

  useEffect(() => {
    const s = state.current;
    s.motion = motion;
    s.tl = timeline(motion);
    const t = motion ? tracePath(motion) : null;
    s.path = t?.path ?? [];
    s.start.copy(t?.start ?? new THREE.Vector3());
    s.cycle = 0;
    s.trailDirty = true;
  }, [motion]);

  useEffect(() => {
    if (!pose || pose.length !== 63 || pose.some((v) => !Number.isFinite(v))) return;
    const s = state.current;
    // Fit both the finished shape and the open hand it starts from.
    toScene(pose, s.target, demo ? openFlat : undefined);
    openPose(s.target, s.open);
    s.blend = makeBlend(s.open, s.target);
    s.cycle = 0;
    s.trailDirty = true;
    if (!state.current.has) {
      state.current.current.forEach((v, i) => v.copy(state.current.target[i]));
      state.current.has = true;
    }
  }, [pose, demo]);

  useEffect(() => {
    if (pulseKey) state.current.pulse = 1;
  }, [pulseKey]);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      el.dataset.webgl = "unavailable";
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    el.appendChild(renderer.domElement);
    renderer.domElement.style.cssText = "width:100%;height:100%;display:block;touch-action:none";

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    camera.position.set(0, 0, 9);
    const hand = new THREE.Group();
    scene.add(hand);
    const glow = glowTexture();
    const disposables: { dispose: () => void }[] = [glow];

    // Bones: crisp core + soft additive halo.
    const boneGeo = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true);
    boneGeo.translate(0, 0.5, 0);
    boneGeo.rotateX(Math.PI / 2);
    const coreMat = new THREE.MeshBasicMaterial({ color: LAVENDER.clone().lerp(VIOLET, 0.45), transparent: true, opacity: 0.95 });
    const haloMat = new THREE.MeshBasicMaterial({ color: VIOLET, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false });
    const cores = new THREE.InstancedMesh(boneGeo, coreMat, HAND_BONES.length);
    const halos = new THREE.InstancedMesh(boneGeo, haloMat, HAND_BONES.length);
    hand.add(halos, cores);
    disposables.push(boneGeo, coreMat, haloMat);

    // Joints.
    const jointGeo = new THREE.SphereGeometry(1, 16, 12);
    const jointMat = new THREE.MeshBasicMaterial({ color: new THREE.Color("#e9fbff") });
    const joints = new THREE.InstancedMesh(jointGeo, jointMat, 21);
    hand.add(joints);
    disposables.push(jointGeo, jointMat);

    const jointGlowGeo = new THREE.BufferGeometry();
    jointGlowGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(21 * 3), 3));
    const jointGlowMat = new THREE.PointsMaterial({ map: glow, color: CYAN, size: 0.85, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true });
    const jointGlow = new THREE.Points(jointGlowGeo, jointGlowMat);
    hand.add(jointGlow);
    disposables.push(jointGlowGeo, jointGlowMat);

    // Demonstration aids: a faint outline of the goal shape and the J/Z trail.
    const ghostGeo = new THREE.BufferGeometry();
    ghostGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(HAND_BONES.length * 6), 3));
    const ghostMat = new THREE.LineBasicMaterial({ color: CYAN, transparent: true, opacity: 0, depthWrite: false });
    const ghost = new THREE.LineSegments(ghostGeo, ghostMat);
    hand.add(ghost);
    const trailFullMat = new THREE.MeshBasicMaterial({ color: LAVENDER, transparent: true, opacity: 0.16, depthWrite: false });
    const trailDoneMat = new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.9, depthWrite: false });
    const trailFull = new THREE.Mesh(new THREE.BufferGeometry(), trailFullMat);
    const trailDone = new THREE.Mesh(new THREE.BufferGeometry(), trailDoneMat);
    hand.add(trailFull, trailDone);
    disposables.push(ghostGeo, ghostMat, trailFullMat, trailDoneMat, { dispose: () => (trailFull.geometry.dispose(), trailDone.geometry.dispose()) });
    const TRAIL_RADIAL = 8;
    let trailSegs = 0;
    const off = new THREE.Vector3();

    // Signal particles travelling along the bones, wrist → fingertips.
    const P = 140;
    const particleBone = new Int32Array(P);
    const particlePhase = new Float32Array(P);
    for (let i = 0; i < P; i++) {
      particleBone[i] = Math.floor(Math.random() * HAND_BONES.length);
      particlePhase[i] = Math.random();
    }
    const partGeo = new THREE.BufferGeometry();
    partGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P * 3), 3));
    const partMat = new THREE.PointsMaterial({ map: glow, color: CYAN, size: 0.32, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
    const particles = new THREE.Points(partGeo, partMat);
    hand.add(particles);
    disposables.push(partGeo, partMat);

    // Ambient dust and a slow technical ring grid behind the hand.
    const D = 360;
    const dustPos = new Float32Array(D * 3);
    for (let i = 0; i < D; i++) {
      const r = 4 + Math.random() * 9;
      const a = Math.random() * Math.PI * 2;
      const b = (Math.random() - 0.5) * Math.PI;
      dustPos.set([Math.cos(a) * Math.cos(b) * r, Math.sin(b) * r * 0.6, Math.sin(a) * Math.cos(b) * r - 3], i * 3);
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
    const dustMat = new THREE.PointsMaterial({ map: glow, color: new THREE.Color("#a9d8ff"), size: 0.12, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false });
    const dust = new THREE.Points(dustGeo, dustMat);
    scene.add(dust);
    disposables.push(dustGeo, dustMat);

    const ringPts: number[] = [];
    for (const r of [2.6, 3.4, 4.2]) {
      for (let i = 0; i < 96; i++) {
        const a0 = (i / 96) * Math.PI * 2;
        const a1 = ((i + 1) / 96) * Math.PI * 2;
        if (r === 3.4 && i % 4 === 3) continue; // dashed middle ring
        ringPts.push(Math.cos(a0) * r, Math.sin(a0) * r, 0, Math.cos(a1) * r, Math.sin(a1) * r, 0);
      }
    }
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      ringPts.push(Math.cos(a) * 4.2, Math.sin(a) * 4.2, 0, Math.cos(a) * 4.45, Math.sin(a) * 4.45, 0);
    }
    const ringGeo = new THREE.BufferGeometry();
    ringGeo.setAttribute("position", new THREE.Float32BufferAttribute(ringPts, 3));
    const ringMat = new THREE.LineBasicMaterial({ color: VIOLET, transparent: true, opacity: 0.16 });
    const ring = new THREE.LineSegments(ringGeo, ringMat);
    ring.position.z = -2.5;
    scene.add(ring);
    disposables.push(ringGeo, ringMat);

    // ---- interaction ----
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    const s = state.current;
    const onDown = (e: PointerEvent) => {
      if (!interactive) return;
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      renderer.domElement.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (dragging) {
        s.goalY += (e.clientX - lastX) * 0.008;
        s.goalX = Math.max(-1.3, Math.min(1.3, s.goalX + (e.clientY - lastY) * 0.008));
        lastX = e.clientX;
        lastY = e.clientY;
      } else if (s.ambient && !s.reduced) {
        const rect = el.getBoundingClientRect();
        s.goalY = 0.35 + ((e.clientX - rect.left) / rect.width - 0.5) * 0.6;
        s.goalX = -0.15 + ((e.clientY - rect.top) / rect.height - 0.5) * 0.35;
      }
    };
    const onUp = () => (dragging = false);
    const onWheel = (e: WheelEvent) => {
      if (!interactive) return;
      e.preventDefault();
      s.zoom = Math.min(2.2, Math.max(0.55, s.zoom * (e.deltaY > 0 ? 0.92 : 1.08)));
    };
    renderer.domElement.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    renderer.domElement.addEventListener("wheel", onWheel, { passive: false });

    // ---- render loop (paused when off-screen or hidden) ----
    let visible = true;
    const io = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting));
    io.observe(el);
    const resize = () => {
      const w = el.clientWidth || 1;
      const h = el.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 0, 1);
    const dir = new THREE.Vector3();
    const scaleV = new THREE.Vector3();
    const tmp = new THREE.Vector3();
    let raf = 0;
    let last = performance.now();
    let clock = 0;

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (!visible || document.hidden) {
        last = now;
        return;
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const motion = s.reduced ? 0 : 1;
      clock += dt * s.speed * motion;

      // Demonstration: pick this frame's goal pose and hand offset.
      const demoOn = s.demo && !s.reduced && s.has && !!s.blend;
      let trace = 1;
      let ghostAlpha = 0;
      let phase: DemoPhase | null = null;
      if (demoOn) {
        s.cycle += dt * s.speed;
        const f = demoAt(s.cycle, s.tl);
        blendPose(s.target, s.blend!, f.curl, s.goal);
        trace = f.trace;
        phase = f.phase;
        if (phase === "open" || phase === "form") ghostAlpha = 0.32 * (1 - (f.curl(0) + f.curl(1) + f.curl(2) + f.curl(3) + f.curl(4)) / 5);
      } else {
        s.goal.forEach((v, i) => v.copy(s.target[i]));
      }
      if (phase !== s.phase) {
        s.phase = phase;
        phaseCb.current?.(phase);
      }
      off.copy(s.anchor);
      if (s.path.length) {
        const x = trace * (s.path.length - 1);
        const i = Math.min(s.path.length - 2, Math.floor(x));
        off.add(tmp.lerpVectors(s.path[i], s.path[i + 1], x - i));
      }

      // Morph towards the goal pose.
      const k = s.reduced ? 1 : 1 - Math.exp(-dt * (demoOn ? 18 : 7));
      s.current.forEach((v, i) => v.lerp(tmp.addVectors(s.goal[i], off), k));

      if (s.trailDirty && s.has) {
        s.trailDirty = false;
        // Centre the hand and its trace together: the fingertip draws, the palm follows.
        s.anchor.copy(s.start);
        if (s.motion) s.anchor.addScaledVector(s.target[TRACE_TIP[s.motion]], -0.5);
        const gp = ghostGeo.attributes.position as THREE.BufferAttribute;
        HAND_BONES.forEach(([a, b], i) => {
          tmp.addVectors(s.target[a], s.anchor);
          gp.setXYZ(i * 2, tmp.x, tmp.y, tmp.z);
          tmp.addVectors(s.target[b], s.anchor);
          gp.setXYZ(i * 2 + 1, tmp.x, tmp.y, tmp.z);
        });
        gp.needsUpdate = true;
        trailFull.geometry.dispose();
        trailDone.geometry.dispose();
        if (s.motion && s.path.length > 1) {
          const tip = s.target[TRACE_TIP[s.motion]];
          const pts = s.path.map((p) => p.clone().add(tip).add(s.anchor));
          trailSegs = pts.length - 1;
          const geo = new THREE.TubeGeometry(new PolyCurve(pts), trailSegs, 0.045, TRAIL_RADIAL, false);
          trailFull.geometry = geo;
          trailDone.geometry = geo.clone();
        } else {
          trailSegs = 0;
          trailFull.geometry = new THREE.BufferGeometry();
          trailDone.geometry = new THREE.BufferGeometry();
        }
      }
      ghostMat.opacity = ghostAlpha;
      ghost.visible = ghostAlpha > 0.005;
      trailFull.visible = trailDone.visible = trailSegs > 0;
      trailDone.geometry.setDrawRange(0, Math.round(trace * trailSegs) * TRAIL_RADIAL * 6);
      s.pulse = Math.max(0, s.pulse - dt * 2.2);
      const pulseScale = 1 + Math.sin(s.pulse * Math.PI) * 0.06;

      // Rotation: ease towards the goal; the hero adds a slow sway.
      const sway = s.ambient ? Math.sin(clock * 0.45) * 0.18 : 0;
      s.rotX += (s.goalX - s.rotX) * Math.min(1, dt * 5);
      s.rotY += (s.goalY + sway - s.rotY) * Math.min(1, dt * 5);
      hand.rotation.set(s.rotX, s.rotY, 0);
      hand.scale.setScalar(pulseScale * (s.motion ? MOTION_SCALE : 1));
      camera.position.z = 9 / s.zoom;
      hand.visible = s.has;
      halos.visible = jointGlow.visible = particles.visible = dust.visible = ring.visible = !s.plain;
      ring.rotation.z = clock * 0.05;
      dust.rotation.y = clock * 0.02;

      if (s.has) {
        const pts = s.current;
        HAND_BONES.forEach(([a, b], i) => {
          dir.subVectors(pts[b], pts[a]);
          const len = dir.length() || 1e-6;
          q.setFromUnitVectors(up, dir.normalize());
          m.compose(pts[a], q, scaleV.set(0.055, 0.055, len));
          cores.setMatrixAt(i, m);
          m.compose(pts[a], q, scaleV.set(0.2, 0.2, len));
          halos.setMatrixAt(i, m);
        });
        cores.instanceMatrix.needsUpdate = true;
        halos.instanceMatrix.needsUpdate = true;
        const gp = jointGlowGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < 21; i++) {
          const r = i === 0 ? 0.13 : isFingertip(i) ? 0.1 : 0.072;
          m.compose(pts[i], q.identity(), scaleV.setScalar(r));
          joints.setMatrixAt(i, m);
          gp.setXYZ(i, pts[i].x, pts[i].y, pts[i].z);
        }
        joints.instanceMatrix.needsUpdate = true;
        gp.needsUpdate = true;
        const pp = partGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < P; i++) {
          const [a, b] = HAND_BONES[particleBone[i]];
          const t = (particlePhase[i] + clock * 0.55) % 1;
          tmp.lerpVectors(pts[a], pts[b], t);
          pp.setXYZ(i, tmp.x, tmp.y, tmp.z);
        }
        pp.needsUpdate = true;
      }
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      renderer.domElement.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      renderer.domElement.removeEventListener("wheel", onWheel);
      cores.dispose();
      halos.dispose();
      joints.dispose();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [interactive]);

  return <div ref={host} className={className} role="img" aria-label={label} />;
});
