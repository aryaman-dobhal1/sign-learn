import { expect, test } from "@playwright/test";

for (const route of ["/", "/dashboard", "/live", "/practice", "/alphabet", "/alphabet/b", "/progress"]) {
  test(`${route} fits a phone screen`, async ({ page }) => {
    await page.goto(route);
    await expect(page.locator("h1").first()).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    await page.screenshot({ path: `test-results/screens/mobile${route === "/" ? "/home" : route}.png` });
  });
}
