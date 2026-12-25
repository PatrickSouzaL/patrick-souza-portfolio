import { expect, type Page, test } from "@playwright/test";
import { disk, folders } from "../../content/disk-report.ts";
import { demoJobs } from "../../content/trampo-demo.ts";
import { allPages, expectNoSidewaysScroll, jump, openReady, pages, phone, settled, walk, watchErrors } from "./apoio.ts";

/** Quantas telas a home pode ter. O celular é a versão editada da página: resumo primeiro, detalhe sob demanda. */
const sizes = [
  { width: 360, height: 780, screens: 20 },
  { width: 390, height: 844, screens: 18.5 },
  { width: 430, height: 932, screens: 16.5 },
] as const;

/** Controle com menos de 44px. Link no meio de uma frase fica de fora, como na WCAG 2.5.8. */
const smallTargets = (page: Page) =>
  page.evaluate(() => {
    const found: string[] = [];
    for (const item of document.querySelectorAll<HTMLElement>('a[href], button, summary, label:has(input), select, [role="tab"]')) {
      if (!item.checkVisibility() || item.closest(".sr-only")) continue;
      const { width, height } = item.getBoundingClientRect();
      const inSentence =
        getComputedStyle(item).display === "inline" &&
        [...item.parentElement!.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent!.trim().length > 1);
      if (width > 0 && !inSentence && Math.min(width, height) < 43.5) found.push(`${Math.round(width)}x${Math.round(height)} ${item.innerText.trim().slice(0, 40)}`);
    }
    return found;
  });

for (const { width, height, screens } of sizes) {
  test.describe(`${width}x${height}`, () => {
    test.use(phone(width, height));

    test("a home cabe na conta de telas, com tudo no HTML", async ({ page }) => {
      const errors = watchErrors(page);
      await openReady(page, "/");
      await walk(page);
      expect((await page.evaluate(() => document.documentElement.scrollHeight)) / height).toBeLessThanOrEqual(screens);
      expect(errors).toEqual([]);
    });

    // O texto em inglês tem outro comprimento: a tela mais estreita é a que acusa.
    for (const path of width === 360 ? allPages : pages) {
      test(`${path}: nada vaza para o lado, e todo controle tem 44px`, async ({ page }) => {
        await openReady(page, path);
        await walk(page);
        await expectNoSidewaysScroll(page);
        expect(await smallTargets(page)).toEqual([]);
        // Com tudo aberto também.
        await page.evaluate(() => document.querySelectorAll("details").forEach((item) => (item.open = true)));
        await expectNoSidewaysScroll(page);
        expect(await smallTargets(page)).toEqual([]);
      });
    }
  });
}

test.describe("toque", () => {
  test.use(phone(390, 844));

  test("menu: abre, leva à seção e fecha; Esc devolve o foco", async ({ page }) => {
    await openReady(page, "/");
    const menu = page.getByRole("navigation", { name: "Principal" });
    const button = page.getByRole("button", { name: "Menu" });
    await button.tap();
    await expect(menu.getByRole("link")).toHaveCount(6);
    await expect(menu).toBeInViewport({ ratio: 1 });
    await menu.getByRole("link", { name: "Stack" }).tap();
    await expect(menu).toBeHidden();
    await expect(page.getByRole("heading", { level: 2, name: "Stack e estudos" })).toBeInViewport({ timeout: 8000 });
    await button.tap();
    await expect(menu).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(button).toBeFocused();
  });

  test("terminal: o ícone abre de verdade", async ({ page }) => {
    await openReady(page, "/");
    await page.getByRole("button", { name: "Terminal" }).tap();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("button", { name: "Fechar" }).tap();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("Trampo.app: abas, arraste e troca de vaga por toque, com a nota sempre à vista", async ({ page }) => {
    await openReady(page, "/");
    const section = page.locator("#trampo-app");
    const bar = section.getByRole("group", { name: "Partes da prévia" });
    const track = section.locator(".demo-track");
    const part = (index: number) => track.locator("> li").nth(index);
    await settled(section.getByRole("radio").first());

    for (const job of demoJobs) {
      await section.locator("label", { hasText: job.label }).tap();
      await expect(bar.locator("[data-score]")).toHaveText(String(job.score));
      await expect(section.locator("[aria-live]")).toHaveText(`Nota ${job.score} de 100. ${job.verdict}.`);
    }
    for (const [index, name] of (["Critérios", "Vaga", "Nota"] as const).entries()) {
      const tab = bar.getByRole("button", { name });
      await tab.tap();
      await expect(tab).toHaveAttribute("aria-current", "true");
      await expect.poll(async () => Math.round((await part(index).boundingBox())!.x)).toBeLessThan(24);
    }
    // Arrastar com o dedo também acerta a aba.
    await track.evaluate((list) => list.scrollTo({ left: 0, behavior: "instant" }));
    await expect(bar.getByRole("button", { name: "Critérios" })).toHaveAttribute("aria-current", "true");

    // Lendo os critérios até embaixo, a barra e a nota continuam presas no alto.
    const top = await track.evaluate((list) => list.getBoundingClientRect().top + scrollY);
    await jump(page, top + 260);
    await expect(bar).toBeInViewport({ ratio: 1 });
    expect((await bar.boundingBox())!.y).toBeLessThan(72);
  });

  test("acordeões: fechados na chegada, abertos no toque", async ({ page }) => {
    await openReady(page, "/");
    await walk(page);
    const folds = page.locator("details.fold");
    expect(await folds.count()).toBeGreaterThan(12);
    expect(await folds.evaluateAll((items) => items.filter((item) => (item as HTMLDetailsElement).open).length)).toBe(0);
    const privacy = page.locator("details.fold", { hasText: "Privacidade" }).first();
    await privacy.locator("summary").tap();
    await expect(privacy.getByText("Perfil e salário nunca vão para a IA.")).toBeVisible();
    await privacy.locator("summary").tap();
    await expect(privacy.getByText("Perfil e salário nunca vão para a IA.")).toBeHidden();
  });

  test("LançaQi: a tela real amplia no toque, em tamanho de leitura", async ({ page }) => {
    await openReady(page, "/");
    const button = page.getByRole("button", { name: /^Ampliar/ });
    await settled(button);
    await button.tap();
    const zoom = page.getByRole("dialog", { name: "Ampliar a tela real" });
    await expect(zoom).toBeInViewport({ ratio: 0.9 });
    const image = zoom.locator("img");
    await expect.poll(() => image.evaluate((item: HTMLImageElement) => item.naturalWidth)).toBeGreaterThanOrEqual(1200);
    expect(await image.evaluate((item) => item.clientWidth)).toBeGreaterThanOrEqual(1200);
    await zoom.getByRole("button", { name: "Fechar" }).tap();
    await expect(zoom).toBeHidden();
  });

  test("disco: barras no lugar do mapa, proporcionais, e o detalhe abre no toque", async ({ page }) => {
    await openReady(page, "/");
    const section = page.locator("#analise-de-disco");
    await settled(section.getByRole("button", { name: /^Users/ }));
    await expect(section.locator(".folder-block").first()).toBeHidden();
    await expect(section.getByRole("button", { expanded: true })).toHaveCount(0);
    const biggest = Math.max(...folders.map((folder) => folder.gb));
    const bars = section.locator(".folder-share > span");
    await expect(bars).toHaveCount(folders.length);
    for (const [index, folder] of folders.entries()) {
      const shown = () => bars.nth(index).evaluate((bar) => bar.getBoundingClientRect().width / bar.parentElement!.getBoundingClientRect().width);
      await expect.poll(shown, folder.name).toBeCloseTo(folder.gb / biggest, 2);
    }
    expect(folders.reduce((sum, folder) => sum + folder.gb, 0)).toBeCloseTo(disk.localGb, 2);
    const windows = section.getByRole("button", { name: /^Windows/ });
    await windows.tap();
    await expect(section.getByText("WinSxS", { exact: true })).toBeVisible();
    await windows.tap();
    await expect(section.getByText("WinSxS", { exact: true })).toHaveCount(0);
  });

  test("stack: o filtro acompanha a rolagem da lista, e cada linha abre no toque", async ({ page }) => {
    await openReady(page, "/");
    const section = page.locator("#stack");
    const filter = section.locator(".stack-filter");
    await settled(filter);
    const top = await section.locator(".stack-cards").evaluate((list) => list.getBoundingClientRect().top + scrollY);
    await jump(page, top + 200);
    await expect(filter).toBeInViewport({ ratio: 1 });
    expect((await filter.boundingBox())!.y).toBeLessThan(72);
    await section.locator("label", { hasText: "Aprofundando" }).tap();
    await expect(section.getByRole("heading", { level: 3 })).toHaveCount(5);
    const docker = section.locator("details", { has: page.getByRole("heading", { name: "Docker", exact: true }) });
    await docker.locator("summary").tap();
    await expect(docker.getByText("Usar a mesma imagem no computador")).toBeVisible();
    // Abrir a linha puxa o fio até quem trabalha com ela, pela margem e sem encostar no texto.
    await expect(section.locator(".wires")).toHaveCSS("opacity", "1");
    const list = (await section.locator(".stack-cards").boundingBox())!;
    for (const box of await section.locator(".wire, .wire-port").evaluateAll((items) => items.map((item) => item.getBoundingClientRect().right))) expect(box).toBeLessThan(list.x);
    await expectNoSidewaysScroll(page);
  });

  test("sem ponteiro, nada de inclinação nem de ímã", async ({ page }) => {
    await openReady(page, "/");
    const badge = page.locator("#aws .badge-link").first();
    await settled(badge);
    const cta = page.locator("#contato .cta");
    for (const target of [badge, cta]) {
      await target.dispatchEvent("pointermove", { pointerType: "touch", clientX: 200, clientY: 200, bubbles: true });
    }
    expect(await badge.getAttribute("data-lit")).toBeNull();
    expect(await badge.locator(".badge-plate").evaluate((plate) => plate.style.transform)).toBe("");
    expect(await cta.evaluate((item) => item.style.translate)).toBe("");
  });
});
