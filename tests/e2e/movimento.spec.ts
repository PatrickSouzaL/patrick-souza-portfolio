import { expect, type Page, test } from "@playwright/test";
import { demoJobs } from "../../content/trampo-demo.ts";
import { jump, openReady, phone, walk } from "./apoio.ts";

const topOf = (page: Page, selector: string) => page.locator(selector).first().evaluate((item) => item.getBoundingClientRect().top + scrollY);
const opacity = (page: Page, selector: string) => page.locator(selector).evaluateAll((items) => items.map((item) => Number(getComputedStyle(item).opacity)));

/** Para a uma tela e meia do alvo: perto o bastante para o código dele chegar, longe o bastante para ainda não tocar. */
async function approach(page: Page, selector: string) {
  await jump(page, (await topOf(page, selector)) - page.viewportSize()!.height * 1.5);
  await expect(page.locator(`${selector}[data-signature="armada"], ${selector} [data-signature="armada"]`).first()).toBeAttached();
}

/** Quanto de cada fio ainda está sob a capa: 1 é apagado, 0 é aceso até o fim. */
const covered = (page: Page, list = ".thread") =>
  page.locator(list).evaluateAll((items) =>
    items.map((item) => {
      const cover = getComputedStyle(item, "::after");
      return Math.round((1 - new DOMMatrix(cover.transform).f / Number.parseFloat(cover.height)) * 1000) / 1000;
    }),
  );

/** Dentro de um acordeão fechado o navegador congela as transições. Aberto, o conteúdo tem de estar inteiro. */
const unfold = (page: Page) => page.locator("details").evaluateAll((items) => items.forEach((item) => ((item as HTMLDetailsElement).open = true)));

/** Tudo o que está animando agora: só `transform` e `opacity`, e laço só dentro da cena que tem a vez. */
const offGrammar = (page: Page) =>
  page.evaluate(() => {
    const allowed = new Set(["offset", "computedOffset", "easing", "composite", "transform", "translate", "scale", "opacity", "overlay", "display", "visibility"]);
    const found = new Set<string>();
    for (const { effect } of document.getAnimations()) {
      if (!(effect instanceof KeyframeEffect)) continue;
      const name = effect.target?.className;
      if (effect.getTiming().iterations === Infinity && !effect.target?.closest("[data-live]")) found.add(`laço em ${name}`);
      for (const frame of effect.getKeyframes()) for (const key of Object.keys(frame)) if (!allowed.has(key)) found.add(`${key} em ${name}`);
    }
    return [...found];
  });

for (const [name, options] of [["computador", { viewport: { width: 1366, height: 768 } }], ["celular", phone(390, 844)]] as const) {
  test.describe(name, () => {
    test.use(options);

    test("gramática: três durações, uma curva, só transform e opacity, e laço só na cena da vez", async ({ page }) => {
      await openReady(page, "/");
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let top = 0; top < height; top += 600) {
        await jump(page, top);
        await page.waitForTimeout(60);
        expect(await offGrammar(page)).toEqual([]);
      }
      // No celular a entrada é mais curta. O resto da gramática é igual.
      const declared = await page.evaluate((durations) => {
        const found = new Set<string>();
        for (const item of document.body.querySelectorAll("*")) {
          for (const part of [undefined, "::before", "::after"]) {
            const style = getComputedStyle(item, part);
            if (/^0s(, 0s)*$/.test(style.transitionDuration)) continue;
            for (const property of style.transitionProperty.split(", ")) if (!/^(transform|translate|opacity|overlay|display|none)$/.test(property)) found.add(`propriedade ${property}`);
            for (const duration of style.transitionDuration.split(", ")) if (!durations.includes(duration)) found.add(`duração ${duration} em ${item.className}`);
            for (const curve of style.transitionTimingFunction.split(/, (?=[a-z])/)) if (curve !== "cubic-bezier(0.22, 1, 0.36, 1)") found.add(`curva ${curve} em ${item.className}`);
          }
        }
        return [...found];
      }, ["0s", "0.15s", name === "celular" ? "0.3s" : "0.5s", "0.9s"]);
      expect(declared).toEqual([]);
    });

    test("rolagem leve: nada no caminho recalcula o estilo da página inteira", async ({ page, browser }) => {
      await openReady(page, "/");
      const elements = await page.locator("body *").count();
      if (name === "computador") await page.mouse.move(500, 400);
      await browser.startTracing(page, { categories: ["devtools.timeline"] });
      await walk(page);
      const { traceEvents } = JSON.parse((await browser.stopTracing()).toString()) as { traceEvents: { name: string; args: { elementCount?: number } }[] };
      const recalculated = traceEvents.filter((event) => event.name === "UpdateLayoutTree").map((event) => event.args.elementCount ?? 0);
      expect(recalculated.length).toBeGreaterThan(20);
      expect(Math.max(...recalculated)).toBeLessThan(elements / 4);
    });

    test("Trampo.app: os sinais esperam apagados, a nota conta uma vez ao entrar e para no valor do HTML", async ({ page, request }) => {
      const { score } = demoJobs[0];
      expect(await (await request.get("/")).text()).toMatch(new RegExp(`data-score=""[^>]*>${score}<`));
      await openReady(page, "/");
      await approach(page, "#trampo-app .demo-track");
      const shown = page.locator("#trampo-app .trampo-ui [data-score]");
      // A espera é só aparência: quem lê o texto da página encontra sempre a nota certa.
      await expect(shown).toHaveText(String(score));
      for (const part of ["[data-mark]", "[data-score]", "[data-points]"]) expect(Math.max(...(await opacity(page, `#trampo-app ${part}`))), part).toBe(0);
      await jump(page, (await topOf(page, "#trampo-app .demo-track")) - 200);
      await expect(shown).toHaveText(String(score));
      for (const part of ["[data-mark]", "[data-score]", "[data-points]"]) {
        await expect.poll(async () => Math.min(...(await opacity(page, `#trampo-app .trampo-ui ${part}`))), part).toBe(1);
      }
      // Os critérios acendem quando a rolagem chega neles: o primeiro já acendeu, e o último ainda não.
      const criteria = () => opacity(page, "#trampo-app .criterion");
      await expect.poll(async () => (await criteria())[0]).toBe(1);
      expect((await criteria()).at(-1)).toBeLessThan(0.5);
      await jump(page, (await topOf(page, "#trampo-app .criterion:last-child")) - 200);
      await expect.poll(async () => Math.min(...(await criteria()), ...(await opacity(page, "#trampo-app .criterion [data-mark]")))).toBe(1);
      // Sair e voltar não repete: a assinatura é uma só.
      await jump(page, 0);
      await page.waitForTimeout(200);
      await jump(page, (await topOf(page, "#trampo-app .demo-track")) - 200);
      await expect(page.locator("#trampo-app [data-signature]")).toHaveCount(0);
      await expect(shown).toHaveText(String(score));
    });

    test("Trampo.app: trocar a vaga antes da hora encerra a espera, e nada fica apagado", async ({ page }) => {
      await openReady(page, "/");
      await approach(page, "#trampo-app .demo-track");
      const job = demoJobs[1];
      await page.locator("#trampo-app").getByRole("radio", { name: job.label }).evaluate((radio: HTMLInputElement) => radio.click());
      await expect(page.locator("#trampo-app [data-signature]")).toHaveCount(0);
      await expect(page.locator("#trampo-app .trampo-ui [data-score]")).toHaveText(String(job.score));
      for (const part of ["[data-mark]", "[data-score]", "[data-points]", "[data-verdict]"]) {
        await expect.poll(async () => Math.min(...(await opacity(page, `#trampo-app ${part}`))), part).toBe(1);
      }
    });

    test("LançaQi: o pulso percorre as quatro camadas e termina no carimbo", async ({ page }) => {
      await openReady(page, "/");
      await approach(page, "#lancaqi .approval");
      expect(await opacity(page, "#lancaqi .flow-node > :first-child")).toEqual([0, 0, 0, 0]);
      expect(await opacity(page, "#lancaqi .ticket-stamp")).toEqual([0]);
      await jump(page, (await topOf(page, "#lancaqi .approval")) - 160);
      await expect(page.locator("#lancaqi .approval")).toHaveAttribute("data-run", "true");
      await expect.poll(() => opacity(page, "#lancaqi .flow-node > :first-child")).toEqual([1, 1, 1, 1]);
      await expect.poll(() => opacity(page, "#lancaqi .ticket-stamp")).toEqual([1]);
    });

    test("disco: varredura, medidores e pastas esperam a vez e terminam completos", async ({ page }) => {
      await openReady(page, "/");
      await approach(page, "#analise-de-disco");
      expect(await page.locator("#analise-de-disco [data-signature]").count()).toBeGreaterThanOrEqual(3);
      await walk(page);
      await expect(page.locator("#analise-de-disco [data-signature]")).toHaveCount(0);
      await expect.poll(() => page.locator("#analise-de-disco").evaluate((section) => section.getAnimations({ subtree: true }).filter((item) => item instanceof CSSTransition).length)).toBe(0);
      const blocks = name === "celular" ? ".folder-share > span" : ".folder-block";
      expect(Math.min(...(await opacity(page, `#analise-de-disco ${blocks}`)))).toBe(1);
    });

    test("os fios de projetos e da trajetória se completam com a rolagem, com a ponta a 65% da tela", async ({ page }) => {
      await openReady(page, "/");
      const { height } = page.viewportSize()!;
      for (const list of [".rail", ".timeline"]) {
        const size = await page.locator(list).evaluate((item) => item.clientHeight);
        await jump(page, (await topOf(page, list)) - height * 0.9);
        await expect.poll(() => covered(page, list)).toEqual([1]);
        await jump(page, (await topOf(page, list)) + size / 2 - height * 0.65);
        await expect.poll(async () => Math.abs((await covered(page, list))[0]! - 0.5)).toBeLessThan(0.02);
        await jump(page, (await topOf(page, list)) + size - height * 0.4);
        await expect.poll(() => covered(page, list)).toEqual([0]);
      }
    });

    test("retrato: começa em cinza e ganha cor com a leitura", async ({ page }) => {
      await openReady(page, "/");
      const color = () => page.locator(".portrait-color").evaluate((layer) => Number(getComputedStyle(layer).opacity));
      await jump(page, (await topOf(page, ".portrait")) - page.viewportSize()!.height * 0.95);
      await expect.poll(color).toBeLessThan(0.15);
      const end = await page.locator("#sobre").evaluate((section) => section.getBoundingClientRect().bottom + scrollY);
      await jump(page, name === "celular" ? (await topOf(page, ".portrait")) - 60 : end - page.viewportSize()!.height);
      await expect.poll(color).toBeGreaterThan(0.95);
    });

    test("com as animações desligadas, nada some e nada fica pela metade", async ({ browser, baseURL }) => {
      const context = await browser.newContext({ ...options, baseURL, bypassCSP: true });
      const page = await context.newPage();
      await openReady(page, "/");
      await page.addStyleTag({ content: "*, *::before, *::after { animation: none !important; transition: none !important; }" });
      await walk(page);
      await expect(page.locator('[data-reveal="espera"]')).toHaveCount(0);
      await expect(page.locator("#trampo-app .trampo-ui [data-score]")).toHaveText(String(demoJobs[0].score));
      await unfold(page);
      for (const selector of ["[data-reveal]", "[data-mark]", ".flow-node > :first-child", ".ticket-stamp", ".portrait-color"]) {
        expect(Math.min(...(await opacity(page, selector))), selector).toBe(1);
      }
      expect(await covered(page)).toEqual([0, 0]);
      await context.close();
    });
  });
}

for (const [name, options] of [["computador", { viewport: { width: 1366, height: 768 } }], ["celular", phone(390, 844)]] as const) {
  test.describe(`movimento reduzido, ${name}`, () => {
    test.use({ ...options, contextOptions: { reducedMotion: "reduce" } });

    test("fica só um fade curto: sem deslocamento, contagem, 3D, inclinação nem rolagem suave", async ({ page }) => {
      await openReady(page, "/");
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
      await expect(page.locator("canvas")).toHaveCount(0);
      await expect(page.locator("#trampo-app .trampo-ui [data-score]")).toHaveText(String(demoJobs[0].score));
      expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe("auto");
      await unfold(page);
      for (const selector of ["[data-reveal]", ".criterion", ".flow-node > :first-child", ".ticket-stamp", ".portrait-color"]) {
        await expect.poll(async () => Math.min(...(await opacity(page, selector))), selector).toBe(1);
      }
      expect(await covered(page)).toEqual([0, 0]);
      // O que resta ligado à rolagem não desloca nada: o fundo do cabeçalho, a barra de progresso e o relevo, que se
      // apaga antes de chegar ao cabeçalho.
      const tied = await page.evaluate(() =>
        document
          .getAnimations()
          .filter((item) => item.timeline !== document.timeline)
          .map((item) => (item.effect as KeyframeEffect).target?.className),
      );
      expect(tied.sort()).toEqual(["progress", "relief", "site-bar"]);
    });

    test("foco e clique continuam respondendo", async ({ page }) => {
      await openReady(page, "/");
      const cta = page.getByRole("link", { name: "Ver os projetos" });
      await page.keyboard.press("Tab");
      await cta.focus();
      for (const [property, value] of [["outline-style", "solid"], ["outline-width", "2px"], ["outline-color", "rgb(0, 229, 153)"]] as const) {
        await expect(cta).toHaveCSS(property, value);
      }
      const again = page.locator("#trampo-app").getByRole("button", { name: "Rodar de novo" }).locator("visible=true").first();
      await again.scrollIntoViewIfNeeded();
      const box = (await again.boundingBox())!;
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      const feedback = () => again.evaluate((item) => Math.max(...["::before", "::after"].map((part) => Number(getComputedStyle(item, part).opacity) * (getComputedStyle(item, part).content === "none" ? 0 : 1))));
      await page.mouse.down();
      await expect.poll(feedback).toBeGreaterThan(0);
      await page.mouse.up();
      await expect(page.locator("#trampo-app .trampo-ui [data-score]")).toHaveText(String(demoJobs[0].score));
    });
  });
}
