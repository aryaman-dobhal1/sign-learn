// Turns noisy per-frame predictions into a steady reading.
//
// Each frame's vote shares are blended into an exponential moving average.
// The steady label is the average's top class, but only while it clears the
// sensitivity threshold. `heldMs` says how long that label has been steady,
// which Spell and Practice use to decide when a sign counts.

export interface StabilizerOptions {
  /** 0–1. Higher = smoother but slower to react. */
  smoothing: number;
  /** Minimum averaged vote share for a label to count as recognised. */
  threshold: number;
  /** How long a missing hand is tolerated before the reading clears (ms). */
  dropoutMs: number;
}

export interface Reading {
  hand: boolean;
  /** Steady label, or null when nothing clears the threshold. */
  label: string | null;
  /** Averaged vote share of the top class, 0–1. */
  score: number;
  /** Top classes of the average, highest first. */
  top: { label: string; score: number }[];
  /** How long `label` has been the steady label, in ms. */
  heldMs: number;
  /** Share of recent frames whose own top class agrees with `label`, 0–1. */
  agreement: number;
}

export const EMPTY_READING: Reading = { hand: false, label: null, score: 0, top: [], heldMs: 0, agreement: 0 };

export class Stabilizer {
  private avg: Float32Array | null = null;
  private labels: string[] = [];
  private current: string | null = null;
  private since = 0;
  private lastHand = -Infinity;
  private recent: (string | null)[] = [];

  constructor(public options: StabilizerOptions) {}

  reset() {
    this.avg = null;
    this.current = null;
    this.recent = [];
  }

  /** Feed one frame. `scores` is null when no hand was found. */
  push(now: number, scores: Float32Array | null, labels: string[]): Reading {
    if (!scores) {
      if (now - this.lastHand > this.options.dropoutMs) this.reset();
      return this.read(now, false);
    }
    this.lastHand = now;
    this.labels = labels;
    // alpha is the weight of the new frame. smoothing 0 → 1 (no smoothing).
    const alpha = Math.min(1, Math.max(0.05, 1 - this.options.smoothing));
    if (!this.avg || this.avg.length !== scores.length) this.avg = Float32Array.from(scores);
    else for (let i = 0; i < scores.length; i++) this.avg[i] += alpha * (scores[i] - this.avg[i]);

    let frameTop = 0;
    for (let i = 1; i < scores.length; i++) if (scores[i] > scores[frameTop]) frameTop = i;
    this.recent.push(labels[frameTop]);
    if (this.recent.length > 12) this.recent.shift();

    return this.read(now, true);
  }

  private read(now: number, hand: boolean): Reading {
    if (!this.avg) {
      this.current = null;
      return { ...EMPTY_READING, hand };
    }
    const top = this.labels
      .map((label, i) => ({ label, score: this.avg![i] }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);
    const best = top[0];
    const label = best && best.score >= this.options.threshold ? best.label : null;
    if (label !== this.current) {
      this.current = label;
      this.since = now;
    }
    const agree = label ? this.recent.filter((l) => l === label).length / Math.max(1, this.recent.length) : 0;
    return { hand, label, score: best?.score ?? 0, top, heldMs: label ? now - this.since : 0, agreement: agree };
  }
}

/**
 * Accepts a sign once it has been held long enough, and not again until the
 * hand has let go of it (changed sign or dropped below the threshold for
 * `releaseMs`). This is what stops "AAAA" when you hold A.
 */
export class HoldGate {
  private armed = true;
  private lastAccepted: string | null = null;
  private releasedSince: number | null = null;

  constructor(public options: { holdMs: number; releaseMs: number }) {}

  reset() {
    this.armed = true;
    this.lastAccepted = null;
    this.releasedSince = null;
  }

  /** Returns the accepted label on the frame it is accepted, otherwise null. */
  update(now: number, reading: Reading): string | null {
    const { label, heldMs } = reading;
    if (!this.armed) {
      if (label !== this.lastAccepted) {
        this.releasedSince ??= now;
        if (now - this.releasedSince >= this.options.releaseMs) {
          this.armed = true;
          this.releasedSince = null;
        }
      } else {
        this.releasedSince = null;
      }
    }
    if (this.armed && label && heldMs >= this.options.holdMs) {
      this.armed = false;
      this.lastAccepted = label;
      this.releasedSince = null;
      return label;
    }
    return null;
  }

  /** 0–1 progress of the current hold, for the on-screen ring. */
  progress(reading: Reading): number {
    if (!this.armed || !reading.label) return 0;
    return Math.min(1, reading.heldMs / this.options.holdMs);
  }
}
