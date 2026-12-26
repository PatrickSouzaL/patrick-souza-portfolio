import { expect, type Page, test } from "@playwright/test";
import { center, expectNoSidewaysScroll, jump, openReady, phone, settled } from "./apoio.ts";

/*
 * Janelas que existem de verdade: a do notebook, em que a barra do navegador come a altura, e a do celular pequeno ou
 * deitado. Nada se cobre, e o que a pessoa usa junto cabe junto na tela.
 */

const notebooks = [[1280, 585], [1366, 625]] as const;
/** A entrada da abertura, da primeira palavra ao cartão. */
const ENTRANCE = 1200;

/** A faixa livre entre o cabeçalho e a barra de estado. */
const free = (page: Page) =>
  page.evaluate(() => ({ top: document.querySelector("header")!.getBoundingClientRect().bottom, bottom: document.querySelector(".status-bar")!.getBoundingClientRect().top }));
const edges = (page: Page, selector: string) =>
  page.locator(selector).evaluateAll((items) => items.map((item) => item.getBoundingClientRect()).map(({ top, bottom, left, right }) => ({ top, bottom, left, right })));
/** Onde a rolagem começa e quanto ela anda enquanto a seção fica presa. */
const ride = (page: Page, selector: string) =>
  page.locator(selector).evaluate((item) => ({ top: item.getBoundingClientRect().top + scrollY, height: item.clientHeight - innerHeight }));

for (const [width, height] of notebooks) {
  for (const path of ["/", "/en"]) {
    test.describe(`${width}x${height} ${path}`, () => {
      test.use({ viewport: { width, height } });

      test("abertura: o cartão do perfil cabe inteiro acima da barra de estado", async ({ page }) => {
        await openReady(page, path);
        await page.waitForTimeout(ENTRANCE);
        const [card] = await edges(page, ".hero-card .lifted");
        const { top, bottom } = await free(page);
        expect(card!.top).toBeGreaterThan(top - 8);
        expect(card!.bottom).toBeLessThanOrEqual(bottom + 8);
      });

      test("Trampo.app: os três passos não se atropelam, em nenhum ponto da rolagem", async ({ page }) => {
        await openReady(page, path);
        await center(page, ".demo-pick");
        await settled(page.locator("#trampo-app").getByRole("radio").first());
        const { top, height: length } = await ride(page, ".demo-stage");
        for (const [share, step] of [[0.08, 0], [0.5, 1], [0.94, 2]] as const) {
          await jump(page, top + length * share);
          await expect(page.locator(".demo-stage")).toHaveAttribute("data-step", String(step));
          await expect(page.locator(".demo-step > p").nth(step)).toHaveCSS("opacity", "1");
          await page.waitForTimeout(450);
          const steps = await edges(page, ".demo-step");
          const texts = await edges(page, ".demo-step > p");
          const { bottom } = await free(page);
          for (const index of [0, 1]) expect(texts[index]!.bottom, `passo ${index + 1}`).toBeLessThanOrEqual(steps[index + 1]!.top + 1);
          expect(texts[step]!.bottom).toBeLessThanOrEqual(bottom);
          expect(texts[step]!.bottom - texts[step]!.top).toBeGreaterThan(40);
        }
      });

      test("LançaQi: os portões e o botão de aprovar cabem na mesma tela", async ({ page }) => {
        await openReady(page, path);
        const approve = page.locator(".desk-part .cta");
        await settled(approve);
        await approve.evaluate((item) => scrollBy({ top: item.getBoundingClientRect().bottom - innerHeight + 48, behavior: "instant" }));
        await page.waitForTimeout(250);
        const { top, bottom } = await free(page);
        for (const node of await edges(page, ".flow-node")) expect(node.top).toBeGreaterThan(top);
        const [button] = await edges(page, ".desk-part .cta");
        expect(button!.bottom).toBeLessThanOrEqual(bottom);
        // Uma linha só: espremido ao lado do título, ele virava três.
        expect(button!.bottom - button!.top).toBeLessThan(56);
        // E com o palco encostado no cabeçalho, que é onde a pessoa para para olhar os portões, ele está inteiro à vista.
        await page.locator(".gate-stage").evaluate((item) => scrollBy({ top: item.getBoundingClientRect().top - document.querySelector("header")!.getBoundingClientRect().bottom, behavior: "instant" }));
        await page.waitForTimeout(250);
        const [resting] = await edges(page, ".desk-part .cta");
        expect(resting!.bottom).toBeLessThanOrEqual((await free(page)).bottom - 12);
      });

      test("trajetória: o marco do meio cabe entre o cabeçalho e a barra de estado", async ({ page }) => {
        await openReady(page, path);
        await center(page, ".trail-stage");
        const { top, height: length } = await ride(page, ".trail");
        for (let share = 0; share <= 1; share += 0.1) {
          await jump(page, top + length * share);
          await page.waitForTimeout(120);
          const limits = await free(page);
          const cards = await edges(page, ".trail-card");
          const card = cards.reduce((best, item) => (Math.abs((item.left + item.right) / 2 - width / 2) < Math.abs((best.left + best.right) / 2 - width / 2) ? item : best));
          expect(card.top, `em ${share.toFixed(1)}`).toBeGreaterThanOrEqual(limits.top - 2);
          expect(card.bottom, `em ${share.toFixed(1)}`).toBeLessThanOrEqual(limits.bottom + 2);
        }
      });
    });
  }
}

for (const [width, height] of [[320, 568], [360, 640], [667, 375], [844, 390]] as const) {
  test.describe(`celular ${width}x${height}`, () => {
    test.use(phone(width, height));

    test("abertura: os botões e os números do cartão cabem na largura, e o convite do relevo não passa por cima dos botões", async ({ page }) => {
      for (const path of ["/", "/en"]) {
        await openReady(page, path);
        await page.waitForTimeout(ENTRANCE);
        await expectNoSidewaysScroll(page);
        const [panel] = await edges(page, ".hero-card .panel");
        for (const word of await edges(page, ".hero-card .panel li > :first-child > :last-child")) expect(word.right, path).toBeLessThanOrEqual(panel!.right - 12);
        const actions = await edges(page, ".hero-actions > a");
        const { bottom } = await free(page);
        for (const action of actions) {
          expect(action.right).toBeLessThanOrEqual(width);
          expect(action.bottom).toBeLessThanOrEqual(bottom);
        }
        const hint = page.locator(".hero-meter-hint");
        if (!(await hint.isVisible())) continue;
        const [text] = await edges(page, ".hero-meter-hint");
        const clear = (item: typeof text) => text!.top >= item!.bottom - 1 || text!.left >= item!.right - 1 || text!.right <= item!.left + 1;
        for (const other of [...actions, ...(await edges(page, ".hero-sensor"))]) expect(clear(other), `${path}: o convite cobre um botão`).toBe(true);
      }
    });
  });
}
