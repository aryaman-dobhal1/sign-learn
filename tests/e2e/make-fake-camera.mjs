// Builds a fake webcam video (Y4M) from real dataset photos, so the browser
// tests can run real hand tracking and recognition without a camera.
// Chrome plays it through --use-file-for-fake-video-capture.
//
//   node tests/e2e/make-fake-camera.mjs [LETTERS] [out.y4m]
//
// Each letter is held for HOLD_S seconds, followed by a short empty gap so
// the app sees the hand let go. Photos are picked from those where hand
// tracking found a hand during extraction (scripts/out/landmarks.jsonl).

import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const letters = (process.argv[2] || "AB").split("");
const out = path.resolve(process.argv[3] || path.join(root, "tests/e2e/.fixtures/fake-camera.y4m"));
const W = 480;
const H = 360;
const FPS = 15;
const HOLD_S = 3.5;
const GAP_S = 1;

// Pick, per letter, a few photos with a confidently detected hand.
const picks = Object.fromEntries(letters.map((l) => [l, []]));
const lines = readline.createInterface({ input: fs.createReadStream(path.join(root, "scripts/out/landmarks.jsonl")) });
for await (const line of lines) {
  const r = JSON.parse(line);
  if (picks[r.label] && r.score > 0.98) picks[r.label].push(r.file.includes("/") ? r.file : `${r.label}/${r.file}`);
}
// Three photos spread across the recording, so the "hand" varies a little.
for (const l of letters) {
  const all = picks[l];
  const spots = process.env.PHOTOS === "1" ? [0.5] : [0.2, 0.5, 0.8];
  picks[l] = all.length <= spots.length ? all : spots.map((f) => all[Math.floor(f * all.length)]);
}
for (const l of letters) if (!picks[l].length) throw new Error(`No extracted photo for ${l}. Run npm run extract first.`);

const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage();

/** Decode a photo in Chrome and return the I420 planes of one frame. */
async function frame(file) {
  const data = file ? fs.readFileSync(path.join(root, "asl_dataset", file)).toString("base64") : null;
  const yuv = await page.evaluate(
    async (data, W, H) => {
      const c = new OffscreenCanvas(W, H);
      const g = c.getContext("2d");
      g.fillStyle = "#3a3a3a";
      g.fillRect(0, 0, W, H);
      if (data) {
        const img = await createImageBitmap(await (await fetch(`data:image/jpeg;base64,${data}`)).blob());
        g.drawImage(img, (W - H) / 2, 0, H, H);
      }
      const px = g.getImageData(0, 0, W, H).data;
      const Y = new Uint8Array(W * H);
      const U = new Uint8Array((W / 2) * (H / 2));
      const V = new Uint8Array((W / 2) * (H / 2));
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
          const i = (y * W + x) * 4;
          const [r, gr, b] = [px[i], px[i + 1], px[i + 2]];
          Y[y * W + x] = Math.round(0.299 * r + 0.587 * gr + 0.114 * b);
          if (y % 2 === 0 && x % 2 === 0) {
            const j = (y / 2) * (W / 2) + x / 2;
            U[j] = Math.round(128 - 0.168736 * r - 0.331264 * gr + 0.5 * b);
            V[j] = Math.round(128 + 0.5 * r - 0.418688 * gr - 0.081312 * b);
          }
        }
      return [Array.from(Y), Array.from(U), Array.from(V)];
    },
    data,
    W,
    H,
  );
  return Buffer.concat(yuv.map((p) => Buffer.from(p)));
}

fs.mkdirSync(path.dirname(out), { recursive: true });
const fd = fs.openSync(out, "w");
fs.writeSync(fd, `YUV4MPEG2 W${W} H${H} F${FPS}:1 Ip A1:1 C420jpeg\n`);
const blank = await frame(null);
const write = (buf, n) => {
  for (let i = 0; i < n; i++) {
    fs.writeSync(fd, "FRAME\n");
    fs.writeSync(fd, buf);
  }
};
write(blank, FPS * GAP_S);
for (const l of letters) {
  // Alternate between a few photos of the letter, like a hand that moves slightly.
  const frames = await Promise.all(picks[l].map(frame));
  const total = Math.round(FPS * HOLD_S);
  for (let i = 0; i < total; i++) write(frames[Math.floor(i / 8) % frames.length], 1);
  write(blank, FPS * GAP_S);
}
fs.closeSync(fd);
await browser.close();
console.log(`Wrote ${out}: ${letters.join("")} (${picks[letters[0]][0]} …)`);
