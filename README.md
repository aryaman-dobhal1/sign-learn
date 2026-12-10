<img src="docs/banner.svg" width="100%" alt="sign-learn: learn the ASL alphabet with your webcam, in the browser">

# SIGN-LEARN

**Learn the ASL fingerspelling alphabet with your webcam.** SIGN-LEARN tracks your hand in the browser, reads the letter you are signing, and coaches you through practice sessions until each letter sticks. There is no server: video, hand points and your progress never leave the device.

![Next.js](https://img.shields.io/badge/Next.js-16-000?style=flat-square&logo=nextdotjs)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?style=flat-square&logo=typescript&logoColor=white)
![MediaPipe](https://img.shields.io/badge/MediaPipe-tasks--vision-0097A7?style=flat-square)
![three.js](https://img.shields.io/badge/three.js-3D%20hands-000?style=flat-square&logo=threedotjs)

![Live recognition reading the letter B from a camera feed](docs/live.png)

## What it does

| Page | What you can do |
| --- | --- |
| **Live** | Hold up a letter and see the tracked skeleton, the reading, the top three candidates and how strongly the model's trees agree. Technical mode adds frame rate, model timings and landmark count. |
| **Spell** | Fingerspell words into text. A sign is typed after you hold it (0.6 s by default); repeating a letter needs a short release. Undo, copy, clear, keyboard shortcuts, letters per minute. |
| **Practice** | Eight session types: first letters, daily challenge, random, A to Z, sixty seconds, accuracy run, words and custom sets. Streaks, XP, levels, personal bests and achievements. A miss shows the reference shape and what the model read instead. |
| **Alphabet** | All 26 letters (plus the dataset's space and delete gestures) as 3D hands you can rotate and zoom, built from real landmark data, with common mistakes from the model's own confusion data. |
| **Progress** | Accuracy per letter, daily activity, letters that need work, achievements, session history. Export as JSON or CSV, or delete it all. |

## How recognition works

```text
camera frame ─► MediaPipe HandLandmarker ─► 21 points × (x, y, z)
            ─► normalise (frame aspect, mirror to the training hand, wrist origin, palm scale)
            ─► random forest, 200 trees ─► vote shares ─► smoothing over frames ─► hold to accept
```

- **Hand tracking**: `@mediapipe/tasks-vision` HandLandmarker, self-hosted (wasm and model in `public/`), GPU delegate with CPU fallback, one hand, 0.7 confidence thresholds as in the original Python version.
- **Classifier**: a random forest trained with the same algorithm as scikit-learn's `RandomForestClassifier` defaults (bootstrap, √63 features per split, Gini, fully grown trees), implemented in TypeScript (`scripts/train/tree.ts`) and saved in a compact binary format the browser reads (`src/features/model-inference/forest.ts`).
- **Confidence** is *tree agreement*: the share of trees voting for the letter, averaged over recent frames. It is not a calibrated probability, and the UI never calls it one.
- **Stability**: an exponential moving average over frames, a sensitivity threshold, and a hold gate that accepts a sign once it is held, then waits for a release before accepting it again.

### Results

Measured by `npm run train` on photos held out from training ([metrics file](public/models/asl-forest.metrics.json)):

| Evaluation (40-tree forests) | Raw coordinates (original pipeline) | Normalised features (used) |
| --- | --- | --- |
| Random 80/20 split | 97.8% | 98.5% |
| Later photos of each recording | 72.4% | 90.5% |
| Same test photos, hand moved and resized in frame | 76.7% | 98.5% |

The dataset's photos come from continuous recordings, so a random split puts near-identical neighbouring frames in both training and test sets and flatters the score. The "later photos" split holds out the last 20% of each letter's recording instead, which is closer to meeting a new situation. The original pipeline fed raw image coordinates to the forest, which ties a letter to where the hand was in the photo; the normalised features fix that, as the third row shows.

**Final model**: 200 trees on normalised features, trained on 50,871 of the 63,590 photos where a hand was found. It scores 98.5% on the random held-out split; an identical forest trained on the earlier 80% of each recording scores 91.1% on the later 20%. The weakest letters are look-alikes: N is read correctly 45.1% of the time (usually confused with M), and R and U are often confused with each other. Per-letter recall and the most common confusions are in the metrics file and on each letter page.

### Limitations

- **Still frames only.** J and Z are traced in the air. The model checks their hand shape, not the movement, and the app says so wherever they appear.
- **One dataset, few hands.** The training photos show a small number of people against similar backgrounds. Expect lower accuracy on your webcam than the numbers above, especially in poor light or with a busy background. Look-alike letters (M/N/S/T/A/E) are the hardest.
- **Space and delete** are gestures defined by the dataset, not ASL signs.
- **Not a translator.** ASL is a full language with its own grammar, facial expressions and thousands of signs. This app teaches the fingerspelling alphabet.
- **No Python parity check.** The original project's trained model was never committed, and the model here is trained fresh from the same dataset in TypeScript. The browser and the training script share one implementation of feature extraction and prediction (`features.ts`, `forest.ts`), and unit tests check that a saved model predicts exactly what the trained one did.

| Landing page | Letter R in the alphabet explorer |
| --- | --- |
| ![Landing page with a 3D hand spelling HELLO](docs/home.png) | ![The 3D hand shape for R with common mistakes](docs/alphabet.png) |

## Privacy

- Hand tracking and recognition run in the page. The end-to-end tests record every network request during live recognition and fail on any request to another origin or any upload.
- The camera stops when you leave a camera page or hide the tab (also tested).
- Progress is stored in IndexedDB in your browser: only which letter was asked, what was recognised, whether it matched and how long it took. Never images or landmarks.

## Run it

```bash
npm install
npm run dev          # http://localhost:3000
```

The trained model is committed in `public/models/`, so the app works without the dataset.

```bash
npm run typecheck && npm run lint
npm test             # unit tests (Vitest)
npm run build && npm run fake-camera && npm run test:e2e   # browser tests (Playwright)
```

The browser tests use a fake webcam: `npm run fake-camera` turns dataset photos into a Y4M video that Chrome plays as a camera, so recognition is tested for real. It needs the dataset and the extracted landmarks (below).

## Retrain the model

1. Download the [ASL Alphabet dataset](https://www.kaggle.com/datasets/grassknoted/asl-alphabet) and put the class folders in `asl_dataset/` (`asl_dataset/A/*.jpg` … `asl_dataset/space/*.jpg`). It is gitignored.
2. `npm run extract` runs the same HandLandmarker the site uses, in headless Chrome, over every photo, and writes `scripts/out/landmarks.jsonl`. It is resumable. Set `CHROME_PATH` if Chrome is not at `/usr/bin/google-chrome`.
3. `npm run train` compares raw and normalised features, trains the final forest and writes the model, its metrics and the reference hand shapes to `public/models/`. `TREES`, `COMPARE_TREES` and `WORKERS` are environment variables.

## Project layout

```text
src/app/                    routes: landing page and (app)/ pages
src/components/             UI by feature (camera, recognition, practice, alphabet, progress, …)
src/features/               framework-free logic, unit-tested
  computer-vision/          camera and hand-tracking loop
  model-inference/          features, forest format and prediction, labels, metrics
  recognition/              smoothing and hold-to-accept
  practice/ learning-analytics/ achievements/ fingerspelling/
scripts/extract/            landmark extraction in headless Chrome
scripts/train/              random forest training in worker threads
tests/unit/ tests/e2e/      Vitest and Playwright
```

## Deploy

It is a static Next.js app with no environment variables. On Vercel, import the repository and deploy with the defaults.
