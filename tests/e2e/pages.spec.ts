import { expect, test } from "@playwright/test";

const ROUTES = ["/", "/dashboard", "/live", "/spell", "/practice", "/alphabet", "/alphabet/a", "/alphabet/space", "/progress", "/settings"];

for (const route of ROUTES) {
  test(`${route} renders without errors`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await page.goto(route);
    await expect(page.locator("h1").first()).toBeVisible();
    await page.waitForTimeout(800);
    expect(errors).toEqual([]);
    await page.screenshot({ path: `test-results/screens/desktop${route === "/" ? "/home" : route}.png`, fullPage: route === "/" });
  });
}

test("unknown letters show the not-found page", async ({ page }) => {
  await page.goto("/alphabet/zz");
  await expect(page.getByText("This page doesn't exist.")).toBeVisible();
});

test("alphabet grid works from the keyboard", async ({ page }) => {
  await page.goto("/alphabet");
  const first = page.locator("main a[href='/alphabet/a']");
  await first.focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(":focus")).toHaveAttribute("href", "/alphabet/b");
  await page.keyboard.press("End");
  await expect(page.locator(":focus")).toHaveAttribute("href", "/alphabet/del");
  await page.getByRole("searchbox", { name: "Search signs" }).fill("q");
  await expect(page.locator("main a[href^='/alphabet/']")).toHaveCount(1);
});

test("practice records results locally and shows a summary", async ({ page }) => {
  await page.goto("/practice?letters=A");
  await expect(page.getByRole("radio", { name: /custom set/i })).toHaveAttribute("aria-checked", "true");
  await page.getByRole("button", { name: "Start session" }).click();
  await page.getByRole("button", { name: /start camera to begin/i }).click();
  // The fake camera alternates A and B, so a result can be a hit or a miss.
  const end = page.getByRole("button", { name: "End session" });
  await expect(end).toBeEnabled({ timeout: 30_000 });
  await end.click();
  await expect(page.getByText("Session complete")).toBeVisible();
  await page.goto("/progress");
  await expect(page.getByRole("table", { name: "Results by letter" })).toContainText("A");
});

test("reduced motion turns off the hero animation", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const duration = await page.locator(".hero-line").first().evaluate((el) => getComputedStyle(el).animationDuration);
  expect(parseFloat(duration)).toBeLessThan(0.01);
});
