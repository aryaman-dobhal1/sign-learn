// Loads the trained forest and turns one detected hand into class scores.
// Runs entirely in the browser; nothing here touches the network except the
// one-time download of the model file from this site.

import { FEATURES, normalizedFeatures, rawFeatures } from "./features";
import { type Forest, parseForest, predictProba } from "./forest";

export const MODEL_URL = "/models/asl-forest.bin";

export interface Scored {
  label: string;
  score: number;
}

export interface Classification {
  /** Every class with its share of tree votes, highest first. */
  ranked: Scored[];
  /** Raw vote shares in the model's label order. */
  scores: Float32Array;
  labels: string[];
  ms: number;
}

let loading: Promise<Classifier> | null = null;

export function loadClassifier(url = MODEL_URL): Promise<Classifier> {
  loading ??= fetch(url)
    .then((r) => {
      if (!r.ok) throw new Error(`The recognition model could not be downloaded (${r.status}).`);
      return r.arrayBuffer();
    })
    .then((buf) => new Classifier(parseForest(buf)))
    .catch((error) => {
      loading = null;
      throw error;
    });
  return loading;
}

export class Classifier {
  readonly labels: string[];
  private features = new Float32Array(FEATURES);
  private scores: Float32Array;

  constructor(readonly forest: Forest) {
    this.labels = forest.header.labels;
    this.scores = new Float32Array(this.labels.length);
  }

  get trainingHand() {
    return this.forest.header.trainingHand;
  }

  /**
   * @param landmarks flat 63-number array of MediaPipe image landmarks
   * @param handedness MediaPipe's "Left"/"Right" for the unmirrored frame
   * @param aspect frame width / height
   */
  classify(landmarks: ArrayLike<number>, handedness: string, aspect: number): Classification {
    const t = performance.now();
    if (this.forest.header.featureMode === "raw") rawFeatures(landmarks, this.features);
    else normalizedFeatures(landmarks, { aspect, mirror: handedness !== this.trainingHand }, this.features);
    predictProba(this.forest, this.features, this.scores);
    const ranked = this.labels.map((label, i) => ({ label, score: this.scores[i] })).sort((a, b) => b.score - a.score);
    return { ranked, scores: this.scores.slice(), labels: this.labels, ms: performance.now() - t };
  }
}
