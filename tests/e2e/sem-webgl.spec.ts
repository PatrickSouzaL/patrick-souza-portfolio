import { expect, test } from "@playwright/test";
import { jump, watchErrors } from "./apoio.ts";

test("sem WebGL, ou com ele só pelo processador, o pôster segura a composição e nada quebra", async ({ page }, info) => {
  const errors = watchErrors(page);
  await page.goto("/");
  expect(await page.evaluate(() => Boolean(document.createElement("canvas").getContext("webgl2")))).toBe(info.project.name === "sem-placa");
  for (const place of [".hero", ".contact"]) {
    await jump(page, place === ".hero" ? 0 : 1e6);
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(2000);
    await expect(page.locator(`${place} [data-relief="poster"]`)).toBeVisible();
    await expect.poll(() => page.locator(`${place} [data-relief] img`).evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(500);
  }
  await expect(page.locator("canvas")).toHaveCount(0);
  await jump(page, 0);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(errors).toEqual([]);
});
