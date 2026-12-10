@AGENTS.md

# SIGN-LEARN

A browser app for learning the ASL fingerspelling alphabet with a webcam. Everything runs client-side: MediaPipe hand tracking, a random-forest letter classifier, and an IndexedDB learning history. There is no backend.

## Commands

- `npm run dev`: dev server
- `npm run typecheck`, `npm run lint`, `npm test` (Vitest, `tests/unit`)
- `npm run test:e2e`: Playwright against `next start` on port 3300. Needs `npm run build` and the fake camera (`npm run fake-camera`), which needs the dataset and `scripts/out/landmarks.jsonl`.
- `npm run extract`, then `npm run train`: rebuild the model from `asl_dataset/` (see README).

## Layout

- `src/features/`: framework-free logic, unit-tested
  - `model-inference/`: features (`features.ts`), forest format and prediction (`forest.ts`), labels and sign descriptions (`labels.ts`), classifier loading
  - `recognition/stabilizer.ts`: smoothing (`Stabilizer`) and hold-to-accept (`HoldGate`)
  - `computer-vision/engine.ts`: camera + HandLandmarker loop, one shared instance via `hooks/use-vision.ts`
  - `practice/plan.ts`, `learning-analytics/`, `achievements/`, `fingerspelling/text.ts`
- `src/components/`: UI per feature; `src/app/(app)/` holds the app routes, `src/app/page.tsx` the landing page
- `scripts/extract/`: runs the same tasks-vision HandLandmarker in headless Chrome over the dataset
- `scripts/train/`: trains the forest in Node worker threads; writes `public/models/asl-forest.bin`, `asl-forest.metrics.json`, `asl-references.json`

## Rules

- Never fake recognition. Previews must be labelled and must not show predictions.
- Training and the browser share `features.ts` and `forest.ts`. If you change feature extraction, bump `FEATURE_VERSION`, re-extract nothing (landmarks are raw) but retrain, and keep the unit tests passing.
- The confidence shown is the share of trees voting for a letter ("tree agreement"), not a calibrated probability. Don't call it accuracy or probability in the UI.
- Difficulty changes challenges only, never the recognition threshold.
- Nothing may be uploaded: no frames, landmarks or results. The e2e privacy test checks that every request is same-origin and that the camera stops when leaving a page.
- J and Z involve motion; the model sees still frames. Say so wherever they appear. Never claim ASL translation.
- Respect reduced motion (`useReducedMotion`, `html[data-motion=reduce]`).
- Copy: sentence case, plain verbs, no exclamation marks.
