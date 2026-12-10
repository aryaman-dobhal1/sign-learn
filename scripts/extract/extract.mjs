// Extract MediaPipe hand landmarks from the ASL alphabet image dataset.
//
// It runs the same @mediapipe/tasks-vision HandLandmarker that the website
// uses, inside headless Chrome, so training features match what the browser
// sees at inference time. Output is one JSON line per image with a hand:
//   {"label":"A","file":"A1.jpg","hand":"Right","score":0.98,"lm":[63],"world":[63]}
//
// Usage: node scripts/extract/extract.mjs [datasetDir] [outFile]
// Resumable: images already present in outFile are skipped.

import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const datasetDir = path.resolve(process.argv[2] || path.join(root, "asl_dataset"));
const outFile = path.resolve(process.argv[3] || path.join(root, "scripts/out/landmarks.jsonl"));
const chrome = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const BATCH = 64;
const WORKERS = Number(process.env.WORKERS || 3); // one Chrome renderer per worker

fs.mkdirSync(path.dirname(outFile), { recursive: true });

// Images already processed (with or without a detected hand).
const done = new Set();
const missFile = outFile.replace(/\.jsonl$/, ".misses.txt");
for (const f of [outFile, missFile]) {
  if (!fs.existsSync(f)) continue;
  const rl = readline.createInterface({ input: fs.createReadStream(f) });
  for await (const line of rl) {
    if (!line) continue;
    done.add(f === outFile ? JSON.parse(line).label + "/" + JSON.parse(line).file : line);
  }
}

const labels = fs.readdirSync(datasetDir).filter((d) => fs.statSync(path.join(datasetDir, d)).isDirectory()).sort();
const todo = [];
for (const label of labels) {
  for (const file of fs.readdirSync(path.join(datasetDir, label)).sort()) {
    if (/\.(jpe?g|png)$/i.test(file) && !done.has(`${label}/${file}`)) todo.push(`${label}/${file}`);
  }
}
console.log(`${labels.length} labels, ${done.size} done, ${todo.length} to go`);
if (!todo.length) process.exit(0);

const types = { ".js": "text/javascript", ".mjs": "text/javascript", ".wasm": "application/wasm", ".html": "text/html", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".task": "application/octet-stream" };
const routes = {
  "/vision/": path.join(root, "node_modules/@mediapipe/tasks-vision/"),
  "/wasm/": path.join(root, "public/mediapipe/"),
  "/models/": path.join(root, "public/models/"),
  "/data/": datasetDir + "/",
};
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split("?")[0]);
  if (url === "/") {
    res.writeHead(200, { "Content-Type": "text/html" });
    return res.end("<!doctype html><title>extract</title>");
  }
  const prefix = Object.keys(routes).find((p) => url.startsWith(p));
  const file = prefix && path.join(routes[prefix], url.slice(prefix.length));
  if (!file || !file.startsWith(routes[prefix]) || !fs.existsSync(file)) {
    res.writeHead(404);
    return res.end();
  }
  res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;

const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ["--no-sandbox"] });
async function openWorker() {
const context = await browser.createBrowserContext();
const page = await context.newPage();
page.on("console", (m) => m.type() === "error" && !m.text().includes("404") && console.error("page:", m.text()));
await page.goto(base + "/");
await page.evaluate(async () => {
  const { FilesetResolver, HandLandmarker } = await import("/vision/vision_bundle.mjs");
  const fileset = await FilesetResolver.forVisionTasks("/wasm");
  window.landmarker = await HandLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: "/models/hand_landmarker.task", delegate: "CPU" },
    runningMode: "IMAGE",
    numHands: 1,
  });
  const r5 = (v) => Math.round(v * 1e5) / 1e5;
  window.run = async (paths) => {
    const out = [];
    for (const p of paths) {
      const blob = await (await fetch("/data/" + p)).blob();
      const bitmap = await createImageBitmap(blob);
      const result = window.landmarker.detect(bitmap);
      bitmap.close();
      if (!result.landmarks.length) {
        out.push({ p, miss: true });
        continue;
      }
      out.push({
        p,
        hand: result.handedness[0][0].categoryName,
        score: r5(result.handedness[0][0].score),
        lm: result.landmarks[0].flatMap((q) => [r5(q.x), r5(q.y), r5(q.z)]),
        world: result.worldLandmarks[0].flatMap((q) => [r5(q.x), r5(q.y), r5(q.z)]),
      });
    }
    return out;
  };
});
return page;
}
const pages = await Promise.all(Array.from({ length: WORKERS }, openWorker));

const out = fs.createWriteStream(outFile, { flags: "a" });
const misses = fs.createWriteStream(missFile, { flags: "a" });
const started = Date.now();
let found = 0;
let next = 0;
let processed = 0;
function record(results) {
  for (const r of results) {
    if (r.miss) {
      misses.write(r.p + "\n");
      continue;
    }
    found++;
    const [label, file] = r.p.split("/");
    out.write(JSON.stringify({ label, file, hand: r.hand, score: r.score, lm: r.lm, world: r.world }) + "\n");
  }
  const before = processed;
  processed += results.length;
  const step = BATCH * 30;
  if (Math.floor(processed / step) > Math.floor(before / step) || processed === todo.length) {
    const rate = processed / ((Date.now() - started) / 1000);
    console.log(`${processed}/${todo.length} images, ${found} hands, ${rate.toFixed(0)}/s, ~${((todo.length - processed) / rate / 60).toFixed(1)} min left`);
  }
}
await Promise.all(pages.map(async (page) => {
  while (next < todo.length) {
    const batch = todo.slice(next, next + BATCH);
    next += BATCH;
    record(await page.evaluate((paths) => window.run(paths), batch));
  }
}));
await new Promise((r) => out.end(r));
await new Promise((r) => misses.end(r));
await browser.close();
server.close();
console.log("Extraction complete:", outFile);
