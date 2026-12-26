import { expect, type Page, test } from "@playwright/test";
import { folders } from "../../content/disk-report.ts";
import { demoJobs } from "../../content/trampo-demo.ts";
import { center, jump, openReady, phone, settled, unfold, walk } from "./apoio.ts";

const sizes = [["computador", { viewport: { width: 1366, height: 768 } }], ["celular", phone(390, 844)]] as const;

const topOf = (page: Page, selector: string) => page.locator(selector).first().evaluate((item) => item.getBoundingClientRect().top + scrollY);
const opacity = (page: Page, selector: string) => page.locator(selector).evaluateAll((items) => items.map((item) => Number(getComputedStyle(item).opacity)));

/** Para a uma tela e meia do alvo: perto o bastante para o código dele chegar, longe o bastante para ainda não tocar. */
async function approach(page: Page, selector: string) {
  await jump(page, (await topOf(page, selector)) - page.viewportSize()!.height * 1.5);
  await expect(page.locator(`${selector}[data-signature="armada"], ${selector} [data-signature="armada"]`).first()).toBeAttached();
}

/** Quanto do fio dos projetos já cresceu, item a item: 0 é apagado, 1 é aceso até o fim. */
const grown = (page: Page) =>
  page.locator(".thread > li:not(:last-child)").evaluateAll((items) => items.map((item) => Math.round(new DOMMatrix(getComputedStyle(item, "::after").transform).d * 100) / 100));

for (const [name, options] of sizes) {
  test.describe(name, () => {
    test.use(options);

    test("o CSS só anima o que a placa de vídeo move sozinha, e o carrossel do celular, que muda de altura", async ({ page }) => {
      await openReady(page, "/");
      await walk(page);
      const found = await page.evaluate(() => {
        const cheap = /^(transform|translate|scale|rotate|opacity|overlay|display|visibility|none)$/;
        // Cor de borda e de texto em peça pequena repinta só ela.
        const small = /^(color|border-color)$/;
        const odd = new Set<string>();
        for (const item of document.body.querySelectorAll("*")) {
          for (const part of [undefined, "::before", "::after"]) {
            const style = getComputedStyle(item, part);
            if (/^0s(, 0s)*$/.test(style.transitionDuration)) continue;
            for (const property of style.transitionProperty.split(", ")) {
              if (cheap.test(property) || small.test(property)) continue;
              if (property === "height" && item.matches(".demo-track, .trail-row")) continue;
              odd.add(`${property} em ${String(item.className)}`);
            }
          }
        }
        const visit = (rules: CSSRuleList) => {
          for (const rule of rules) {
            if (rule instanceof CSSKeyframesRule) {
              for (const frame of rule.cssRules) for (const property of (frame as CSSKeyframeRule).style) if (!cheap.test(property)) odd.add(`${property} em @keyframes ${rule.name}`);
            } else if ("cssRules" in rule) visit((rule as CSSGroupingRule).cssRules);
          }
        };
        for (const sheet of document.styleSheets) visit(sheet.cssRules);
        return [...odd];
      });
      expect(found).toEqual([]);
    });

    test("rolagem leve: nada no caminho recalcula o estilo da página inteira", async ({ page, browser }) => {
      // Duas descidas inteiras, a segunda com gravação: com a máquina ocupada, passa do tempo comum.
      test.slow();
      await openReady(page, "/");
      await walk(page);
      await jump(page, 0);
      const elements = await page.locator("body *").count();
      if (name === "computador") await page.mouse.move(500, 400);
      await browser.startTracing(page, { categories: ["devtools.timeline"] });
      await walk(page);
      const { traceEvents } = JSON.parse((await browser.stopTracing()).toString()) as { traceEvents: { name: string; args: { elementCount?: number } }[] };
      const recalculated = traceEvents.filter((event) => event.name === "UpdateLayoutTree").map((event) => event.args.elementCount ?? 0);
      expect(recalculated.length).toBeGreaterThan(20);
      expect(Math.max(...recalculated)).toBeLessThan(elements / 4);
    });

    test("Trampo.app: a nota conta uma vez ao entrar e para no valor do HTML", async ({ page, request }) => {
      const { score } = demoJobs[0];
      expect(await (await request.get("/")).text()).toMatch(new RegExp(`data-score=""[^>]*>${score}<`));
      await openReady(page, "/");
      await approach(page, "#trampo-app figure");
      const shown = page.locator("#trampo-app .trampo-ui [data-score]");
      // A espera é só aparência: quem lê o texto da página encontra sempre a nota certa.
      expect(await shown.textContent()).toBe(String(score));
      await jump(page, (await topOf(page, "#trampo-app figure")) - 160);
      await expect(page.locator("#trampo-app [data-signature]")).toHaveCount(0);
      await expect.poll(() => shown.textContent()).toBe(String(score));
      for (const part of ["[data-mark]", "[data-score]", "[data-points]"]) {
        await expect.poll(async () => Math.min(...(await opacity(page, `#trampo-app .trampo-ui ${part}`))), part).toBe(1);
      }
      // Sair e voltar não repete: a entrada é uma só.
      await jump(page, 0);
      await page.waitForTimeout(200);
      await jump(page, (await topOf(page, "#trampo-app figure")) - 160);
      await expect(page.locator("#trampo-app [data-signature]")).toHaveCount(0);
      await expect.poll(() => shown.textContent()).toBe(String(score));
    });

    test("LançaQi: os portões acendem um a um quando chegam à tela", async ({ page }) => {
      await openReady(page, "/");
      await approach(page, "#lancaqi");
      await jump(page, (await topOf(page, ".gate-stage")) - 120);
      await expect(page.locator('.flow-step[data-state="passou"]')).toHaveCount(4, { timeout: 10_000 });
    });

    test("o fio dos projetos se completa com a rolagem", async ({ page }) => {
      await openReady(page, "/");
      const { height } = page.viewportSize()!;
      const top = await topOf(page, ".thread");
      const size = await page.locator(".thread").evaluate((item) => item.clientHeight);
      await jump(page, top - height * 0.9);
      await expect.poll(async () => Math.max(...(await grown(page)))).toBe(0);
      await jump(page, top + size - height * 0.4);
      await expect.poll(async () => Math.min(...(await grown(page)))).toBe(1);
      await expect.poll(() => page.locator(".thread-node").evaluateAll((items) => Math.min(...items.map((item) => Number(getComputedStyle(item, "::after").opacity))))).toBe(1);
    });

    test("com as animações do CSS desligadas, nada some e nada fica pela metade", async ({ browser, baseURL }) => {
      const context = await browser.newContext({ ...options, baseURL, bypassCSP: true });
      const page = await context.newPage();
      await openReady(page, "/");
      await page.addStyleTag({ content: "*, *::before, *::after { animation: none !important; transition: none !important; }" });
      await walk(page);
      await expect(page.locator('[data-reveal="espera"]')).toHaveCount(0);
      await expect(page.locator("#trampo-app .trampo-ui [data-score]")).toHaveText(String(demoJobs[0].score));
      await unfold(page);
      for (const selector of ["[data-reveal]", "[data-mark]", ".flow-node > :first-child"]) {
        expect(Math.min(...(await opacity(page, selector))), selector).toBe(1);
      }
      expect(await grown(page)).toEqual([1, 1]);
      await context.close();
    });
  });

  test.describe(`movimento reduzido, ${name}`, () => {
    test.use({ ...options, contextOptions: { reducedMotion: "reduce" } });

    test("a versão calma é completa: quadro parado em cada seção, tudo à vista e nada preso à rolagem", async ({ page }) => {
      await openReady(page, "/");
      await expect(page.locator("html")).toHaveAttribute("data-field", "still");
      const moved = await page
        .locator('[data-reveal="espera"]')
        .evaluateAll((items) => items.map((item) => getComputedStyle(item).transform).filter((value) => value !== "none" && value !== "matrix(1, 0, 0, 1, 0, 0)"));
      expect(moved).toEqual([]);
      const longest = await page.evaluate(() =>
        Math.max(
          ...[...document.body.querySelectorAll("*")].flatMap((item) =>
            [undefined, "::before", "::after"].flatMap((part) => getComputedStyle(item, part).transitionDuration.split(", ").map(parseFloat)),
          ),
        ),
      );
      expect(longest).toBeLessThanOrEqual(0.2);

      await walk(page);
      await expect(page.locator('[data-reveal="espera"]')).toHaveCount(0);
      await expect(page.locator("[data-signature]")).toHaveCount(0);
      // O fundo vira foto: uma por seção, e uma em cada moldura que a página reserva para ele.
      for (const image of await page.locator(".scene-still img, .frame-still img").all()) {
        if (await image.evaluate((item) => item.checkVisibility())) await expect.poll(() => image.evaluate((item: HTMLImageElement) => item.naturalWidth)).toBeGreaterThan(500);
      }
      expect(await page.locator(".scene-still").count()).toBe(8);
      expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe("auto");

      // Cada momento, na versão parada: o texto e as peças estão inteiros e no lugar.
      await expect(page.locator("#trampo-app .trampo-ui [data-score]")).toHaveText(String(demoJobs[0].score));
      await expect(page.locator('.flow-step[data-state="passou"]')).toHaveCount(4);
      await expect(page.locator(".slab")).toHaveCount(folders.length);
      await expect(page.locator(".graph-chips")).toHaveCSS("opacity", "1");
      const trail = page.locator(".trail-row li");
      for (let index = 0; index < (await trail.count()); index += 1) await expect(trail.nth(index)).toBeVisible();
      if (name === "computador") expect(await page.locator(".trail").evaluate((item) => item.clientHeight / innerHeight)).toBeLessThan(2);
      expect(await page.locator(".portrait img").evaluate((image) => getComputedStyle(image).opacity)).toBe("1");
      await unfold(page);
      await expect.poll(async () => Math.min(...(await opacity(page, "[data-reveal]")))).toBe(1);
      expect(await grown(page)).toEqual([1, 1]);
      // O que resta ligado à rolagem não desloca nada: o fundo do cabeçalho e a barra de progresso.
      const tied = await page.evaluate(() =>
        document
          .getAnimations()
          .filter((item) => item.timeline !== document.timeline)
          .map((item) => (item.effect as KeyframeEffect).target?.className),
      );
      expect(tied.sort()).toEqual(["progress", "site-bar"]);
    });

    test("a foto do diagrama tem os rótulos, e derrubar uma zona troca a foto", async ({ page }) => {
      await openReady(page, "/");
      const frame = page.locator(".cloud-view .frame-still");
      await center(page, ".cloud-view");
      await expect(frame).toBeVisible();
      await expect(frame.locator(".spot").first()).toBeVisible();
      await expect(frame.locator("img")).toHaveAttribute("src", /quadro-aws\.webp/);
      const drop = page.locator(".cloud-panel button").first();
      await settled(drop);
      await drop.click();
      await expect(frame.locator("img")).toHaveAttribute("src", /quadro-aws-a\.webp/);
      await expect(frame.locator('.spot[data-state="fora"]').first()).toBeVisible();
      // No grafo, cada nó da foto leva o nome dele, e nenhum fica sem lugar, seja qual for o nó aceso.
      await center(page, ".graph-view");
      const chips = page.locator(".graph-chips button");
      await settled(chips.first());
      for (const chip of [chips.first(), chips.nth(1), chips.last()]) {
        await chip.click();
        await expect(chip).toHaveAttribute("aria-pressed", "true");
        await expect(page.locator(".graph-tag:not([data-shy])")).toHaveCount(10);
      }
      await expect(page.locator(".graph-tag > span").first()).toBeVisible();
    });

    test("foco e clique continuam respondendo", async ({ page }) => {
      await openReady(page, "/");
      const cta = page.getByRole("link", { name: "Ver os projetos" });
      await page.keyboard.press("Tab");
      await cta.focus();
      for (const [property, value] of [["outline-style", "solid"], ["outline-width", "2px"], ["outline-color", "rgb(0, 229, 153)"]] as const) {
        await expect(cta).toHaveCSS(property, value);
      }
      const drop = page.locator(".cloud-stage").getByRole("button").first();
      await settled(drop);
      await drop.click();
      // Sem espera nem viagem: o registro aparece inteiro.
      await expect(page.locator(".cloud-log li")).toHaveCount(5);
    });
  });
}
