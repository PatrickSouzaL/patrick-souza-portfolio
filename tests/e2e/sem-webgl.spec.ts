import { expect, test } from "@playwright/test";
import { jump, watchErrors } from "./apoio.ts";

test("com WebGL desligado, o quadro parado de cada seção segura a composição e nada quebra", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/");
  expect(await page.evaluate(() => document.createElement("canvas").getContext("webgl2"))).toBeNull();
  await expect(page.locator("html")).toHaveAttribute("data-field", "still");
  // Uma foto por seção e, no computador, uma em cada moldura reservada para a cena.
  const stills = page.locator(".scene-still, .frame-still").filter({ visible: true });
  expect(await stills.count()).toBe(12);
  for (let index = 0; index < (await stills.count()); index += 1) {
    const still = stills.nth(index);
    const top = await still.evaluate((item) => item.getBoundingClientRect().top + scrollY);
    await jump(page, top);
    await expect(still).toBeVisible();
    await expect.poll(() => still.locator("img").evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(500);
  }
  await jump(page, 0);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(errors).toEqual([]);
});
