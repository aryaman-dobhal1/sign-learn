import { expect, test } from "@playwright/test";

// The fake camera shows dataset photos of A, then B (see make-fake-camera.mjs).

test("live recognition reads a real hand from the camera", async ({ page }) => {
  await page.goto("/live");
  await page.getByRole("button", { name: /turn on camera/i }).click();
  await expect(page.getByText(/Recognised A, \d+% tree agreement/)).toBeAttached({ timeout: 30_000 });
  await expect(page.getByText(/Recognised B, \d+% tree agreement/)).toBeAttached({ timeout: 30_000 });
});

test("spell mode types held signs", async ({ page }) => {
  await page.goto("/spell");
  await page.getByRole("button", { name: /start spelling/i }).click();
  const text = page.getByRole("region", { name: "Spelled text" });
  await expect(text).toContainText("AB", { timeout: 40_000 });
});

test("privacy: nothing leaves the device and the camera turns off on exit", async ({ page }) => {
  const requests: { url: string; method: string }[] = [];
  page.on("request", (r) => requests.push({ url: r.url(), method: r.method() }));
  await page.goto("/live");
  await page.getByRole("button", { name: /turn on camera/i }).click();
  await expect(page.getByText(/Recognised A/)).toBeAttached({ timeout: 30_000 });
  await page.waitForTimeout(2000);

  const origin = new URL(page.url()).origin;
  const foreign = requests.filter((r) => !r.url.startsWith(origin) && !r.url.startsWith("data:") && !r.url.startsWith("blob:"));
  expect(foreign, "requests to other origins").toEqual([]);
  const uploads = requests.filter((r) => r.method !== "GET" && r.method !== "HEAD");
  expect(uploads, "uploads").toEqual([]);

  const live = () => page.evaluate(() => (window as unknown as { __tracks?: () => number }).__tracks?.() ?? -1);
  await page.evaluate(() => {
    const v = document.querySelector("video") as HTMLVideoElement;
    const tracks = (v.srcObject as MediaStream).getTracks();
    (window as unknown as { __tracks: () => number }).__tracks = () => tracks.filter((t) => t.readyState === "live").length;
  });
  expect(await live()).toBe(1);
  await page.getByRole("link", { name: "Alphabet" }).first().click();
  await expect(page).toHaveURL(/alphabet/);
  await expect.poll(live).toBe(0);
});
