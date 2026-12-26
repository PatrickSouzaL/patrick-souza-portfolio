import { expect, type Page, test } from "@playwright/test";
import { demoJobs, replay } from "../../content/trampo-demo.ts";
import { frames, jump, openReady, phone, settled, verdictOf, walk, watchErrors } from "./apoio.ts";

test("abertura: nome, especialidade e resumo do perfil no primeiro quadro", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("h1")).toHaveText("Patrick Souza — Infraestrutura, Cloud & Automação");
  const card = page.getByRole("complementary", { name: "Resumo do perfil" });
  for (const text of ["Hype Tecnologia", "AWS Certified", "projetos em produção", "10.784", "Ctrl+K"]) await expect(card).toContainText(text);
  await expect(card).toBeInViewport({ ratio: 0.95 });
});

for (const [width, height] of [[1440, 900], [1366, 768], [1024, 768], [430, 932], [390, 844], [360, 640]] as const) {
  test(`abertura em ${width}x${height}: os dois botões à vista sem rolar e o título sem comer a tela`, async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, ...(width < 768 ? phone(width, height) : { viewport: { width, height } }) });
    const page = await context.newPage();
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    for (const name of ["Ver os projetos", "Falar comigo"]) await expect(page.getByRole("link", { name })).toBeInViewport({ ratio: 1 });
    const { lines, share } = await page.locator("h1").evaluate((title) => {
      const parts = [...title.children].map((part) => part.getBoundingClientRect().height / parseFloat(getComputedStyle(part).lineHeight));
      return { lines: Math.round(parts.reduce((sum, value) => sum + value, 0)), share: title.getBoundingClientRect().height / innerHeight };
    });
    expect(lines).toBeLessThanOrEqual(3);
    expect(share).toBeLessThan(0.25);
    await context.close();
  });
}

for (const width of [1366, 390]) {
  test(`tipografia em ${width}px: corpo de leitura folgado, degrau pequeno só no que é curto, e mono só onde cabe`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    const report = await page.evaluate(() => {
      const tiny = new Set<string>();
      const small = new Set<string>();
      const faint = new Set<string>();
      const tight = new Set<string>();
      const mono = new Set<string>();
      // A cor pode vir em `oklab` ou `color-mix`: quem converte é o próprio navegador. O contraste é com o preto da página
      // e, na letra escura da peça escolhida, com o branco que ela ganha por baixo.
      const paint = new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true })!;
      const contrast = (color: string) => {
        paint.fillStyle = "#060807";
        paint.fillRect(0, 0, 1, 1);
        paint.fillStyle = color;
        paint.fillRect(0, 0, 1, 1);
        const [r, g, b] = [...paint.getImageData(0, 0, 1, 1).data].map((value) => (value <= 10.31 ? value / 3294.6 : ((value / 255 + 0.055) / 1.055) ** 2.4));
        const light = 0.2126 * r! + 0.7152 * g! + 0.0722 * b! + 0.05;
        return light < 0.1 ? 0.95 / light : light / 0.0523;
      };
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const text = walker.currentNode.textContent?.trim() ?? "";
        const element = walker.currentNode.parentElement!;
        if (!text || !element.checkVisibility() || element.closest("script, svg, .sr-only")) continue;
        const style = getComputedStyle(element);
        const size = parseFloat(style.fontSize);
        const isMono = style.fontFamily.includes("JetBrains");
        if (size < 12.5) tiny.add(`${size}px ${text.slice(0, 40)}`);
        // Abaixo do corpo ficam rótulo, nota e código. Parágrafo é leitura, e leitura não encolhe.
        if (size < 15 && !isMono && text.length > 130) small.add(`${size}px ${text.slice(0, 60)}`);
        // Letra pequena e cinza-claro não andam juntos. A prévia do produto tem as cores dela.
        if (size < 16 && !element.closest(".trampo-ui, .slab, [aria-disabled=true], :disabled, .choice, .cta") && contrast(style.color) < 7) faint.add(`${Math.round(contrast(style.color) * 10) / 10} ${text.slice(0, 40)}`);
        if (size >= 32 && !isMono && parseFloat(style.lineHeight) / size < 1.075) tight.add(text.slice(0, 40));
        if (isMono && text.length > 32 && !element.closest("pre")) mono.add(text.slice(0, 60));
      }
      const name = getComputedStyle(document.querySelector("h1 > span")!);
      const body = getComputedStyle(document.body);
      return {
        tiny: [...tiny],
        small: [...small],
        faint: [...faint],
        tight: [...tight],
        mono: [...mono],
        h1: { size: parseFloat(name.fontSize), ratio: parseFloat(name.lineHeight) / parseFloat(name.fontSize) },
        body: { size: parseFloat(body.fontSize), ratio: parseFloat(body.lineHeight) / parseFloat(body.fontSize), family: body.fontFamily },
      };
    });
    expect(report.tiny).toEqual([]);
    expect(report.small).toEqual([]);
    expect(report.faint).toEqual([]);
    expect(report.tight).toEqual([]);
    expect(report.mono).toEqual([]);
    const [name, body] = width < 1024 ? [[40, 44], [16, 17]] as const : [[44, 64], [15, 17]] as const;
    expect(report.h1.size).toBeGreaterThanOrEqual(name[0]);
    expect(report.h1.size).toBeLessThanOrEqual(name[1]);
    expect(report.h1.ratio).toBeGreaterThanOrEqual(1.075);
    expect(report.body.size).toBeGreaterThanOrEqual(body[0]);
    expect(report.body.size).toBeLessThanOrEqual(body[1]);
    expect(report.body.ratio).toBeGreaterThanOrEqual(1.58);
    expect(report.body.family).toMatch(/^-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text"/);
  });
}

const waiting = (page: Page) => page.locator('[data-reveal="espera"]').count();

test("entrada ao rolar: só apaga o que está fora da tela, nunca a ponto de não se ler, e mostra tudo no caminho", async ({ page }) => {
  await page.goto("/");
  await expect.poll(() => waiting(page)).toBeGreaterThan(20);
  const onScreen = await page.locator('[data-reveal="espera"]').evaluateAll((items) => items.filter((item) => item.getBoundingClientRect().top < innerHeight).length);
  expect(onScreen).toBe(0);
  const floor = await page.locator('[data-reveal="espera"]').evaluateAll((items) => Math.min(...items.map((item) => Number(getComputedStyle(item).opacity))));
  expect(floor).toBeGreaterThanOrEqual(0.65);
  await walk(page);
  await expect.poll(() => waiting(page)).toBe(0);
  await expect.poll(() => page.locator("[data-reveal]").evaluateAll((items) => items.filter((item) => getComputedStyle(item).opacity !== "1").length)).toBe(0);
});

test("salto direto para o fim da página não deixa bloco escondido para trás", async ({ page }) => {
  await openReady(page, "/");
  await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
  await expect.poll(() => waiting(page)).toBe(0);
});

test("salto por âncora para na seção certa, com o título à vista e abaixo do cabeçalho", async ({ page }) => {
  await page.goto("/");
  for (const [name, heading] of [["AWS", "Certificações AWS"], ["Stack", "Stack e estudos"], ["Sobre", "Sobre e trajetória"], ["Contato", "Vamos conversar"], ["Projetos", "O que eu construo"]] as const) {
    await page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name, exact: true }).click();
    const title = page.getByRole("heading", { level: 2, name: heading });
    await expect(title).toBeInViewport({ timeout: 15_000 });
    await expect.poll(async () => (await title.boundingBox())!.y).toBeGreaterThan(76);
    await expect(title).toHaveCSS("opacity", "1");
  }
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`cabeçalho: transparente no alto, sólido e à mão ao rolar (movimento: ${reducedMotion})`, async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, reducedMotion });
    const page = await context.newPage();
    await page.goto("/");
    const backdrop = () => page.locator(".site-bar").evaluate((bar) => Number(getComputedStyle(bar, "::before").opacity));
    const nav = page.getByRole("navigation", { name: "Principal" });
    expect(await backdrop()).toBe(0);
    // O fundo já está inteiro quando o título da abertura chega ao cabeçalho.
    await jump(page, 60);
    await expect.poll(backdrop).toBe(1);
    await jump(page, 3000);
    await expect.poll(backdrop).toBe(1);
    await expect(nav).toBeInViewport({ ratio: 1 });
    await page.setViewportSize({ width: 390, height: 844 });
    // No celular sobra uma linha só, com a marca, o terminal e o menu: o cabeçalho não pode comer a tela de leitura.
    await expect(nav).toBeHidden();
    await expect(page.getByRole("button", { name: "Menu" })).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("button", { name: "Terminal" })).toBeInViewport({ ratio: 1 });
    expect(await page.locator(".site-bar").evaluate((bar) => bar.getBoundingClientRect().bottom)).toBeLessThan(56);
    await context.close();
  });
}

test("projetos: hover e foco trocam a prova ao lado, e a linha leva à seção", async ({ page }) => {
  await openReady(page, "/");
  const section = page.locator("#projetos");
  const proofs = section.locator(".stage > *");
  const rows = section.getByRole("listitem").getByRole("link");
  await expect(rows).toHaveCount(3);
  await settled(rows.first());
  const shown = () => proofs.evaluateAll((items) => items.map((item) => getComputedStyle(item).opacity));
  await expect.poll(shown).toEqual(["1", "0", "0"]);
  await rows.nth(1).hover();
  await expect.poll(shown).toEqual(["0", "1", "0"]);
  await page.mouse.move(2, 2);
  await rows.nth(2).focus();
  await expect.poll(shown).toEqual(["0", "0", "1"]);
  await rows.nth(2).press("Enter");
  await expect(page.getByRole("heading", { level: 2, name: "Análise de disco e hardware" })).toBeInViewport({ timeout: 8000 });
});

test("Trampo.app: trocar a vaga muda página, nota, veredito e pontos", async ({ page }) => {
  const errors = watchErrors(page);
  await openReady(page, "/");
  const section = page.locator("#trampo-app");
  await settled(section.getByRole("radio").first());
  for (const job of demoJobs) {
    await section.getByRole("radio", { name: job.label }).check();
    // Presa à rolagem, a demonstração mostra um painel por vez: os outros já estão prontos atrás dele.
    await expect(section.getByRole("article", { name: job.title, includeHidden: true })).toBeAttached();
    const popup = section.locator(".trampo-ui").last();
    await expect(popup).toContainText(`Vaga lida da página: ${job.text.length} caracteres.`);
    await expect(popup).toContainText(`${job.score} de 100`);
    await expect(popup).toContainText(verdictOf(job));
    await expect(popup).toContainText(job.summary);
    await expect(section.locator("[aria-live]")).toHaveText(`Nota ${job.score} de 100. ${verdictOf(job)}.`);
    await expect(section.locator("mark")).toHaveCount("trap" in job ? 1 : 0);
  }
  expect(errors).toEqual([]);
});

test("Trampo.app: rodar de novo refaz a conta e chega sempre à mesma nota", async ({ page }) => {
  test.slow();
  await openReady(page, "/");
  const section = page.locator("#trampo-app");
  const again = section.locator(".hud-tools").getByRole("button", { name: replay.label });
  const score = section.locator(".trampo-ui [data-score]");
  await settled(again);
  // Guarda cada valor que a nota mostra: a conta tem de recomeçar do zero, e não de um número pronto.
  await score.evaluate((node) => {
    const page = window as unknown as { shown: string[] };
    page.shown = [];
    new MutationObserver(() => page.shown.push(node.textContent!)).observe(node, { childList: true, characterData: true, subtree: true });
  });
  const shown = () => page.evaluate(() => (window as unknown as { shown: string[] }).shown);
  /** A soma pode passar pela nota final antes de terminar: a conta só acabou quando nada muda por vários quadros. */
  const settledOn = (value: number) => async () => {
    const count = (await shown()).length;
    await frames(page, 30);
    const now = await shown();
    return now.length === count && (await score.textContent()) === String(value);
  };
  for (const job of demoJobs) {
    await section.getByRole("radio", { name: job.label }).check();
    await expect.poll(settledOn(job.score), { timeout: 15_000 }).toBe(true);
    const seen = [String(job.score)];
    for (let run = 0; run < 2; run += 1) {
      await expect(score).toHaveText(String(job.score));
      await page.evaluate(() => void ((window as unknown as { shown: string[] }).shown.length = 0));
      await again.click();
      seen.push(String(job.score));
      await expect(section.locator(".hud-tools p")).toHaveText(seen.join(""));
      await expect.poll(settledOn(job.score), { timeout: 15_000 }).toBe(true);
      const values = await shown();
      expect(values.filter((value) => !/^\d+$/.test(value))).toEqual([]);
      expect(values[0]).toBe("0");
      expect(values.at(-1)).toBe(String(job.score));
      expect(values.length).toBeGreaterThan(5);
    }
    const points = await section.locator("[data-points]").allTextContents();
    expect(points.reduce((sum, text) => sum + Number(text.replace("−", "-")), 0)).toBe(job.score);
  }
});

test("relatório de disco: abas pelo teclado, código e rótulos que cabem nos blocos", async ({ page }) => {
  await openReady(page, "/cases/analise-de-disco");
  const report = page.getByRole("tab", { name: "Relatório Visual" });
  const code = page.getByRole("tab", { name: "Código PowerShell" });
  await expect(report).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText("WKSTN-LAB-01")).toBeVisible();

  for (const width of [1920, 1440, 1024]) {
    await page.setViewportSize({ width, height: 900 });
    const labels = await page.locator(".folder-label > span").evaluateAll((items) =>
      items.filter((item) => item.checkVisibility()).map((item) => [item.textContent, item.scrollWidth <= item.clientWidth + 1]),
    );
    expect(labels.length, `${width}px`).toBeGreaterThan(0);
    expect(labels.filter(([, fits]) => !fits), `${width}px`).toEqual([]);
  }

  await report.focus();
  await page.keyboard.press("ArrowRight");
  await expect(code).toBeFocused();
  await expect(page.getByText("function Get-MachineHealth")).toBeVisible();
  await expect(page.getByText("WKSTN-LAB-01")).toBeHidden();
  await page.keyboard.press("Home");
  await expect(report).toBeFocused();
  await expect(page.getByText("WKSTN-LAB-01")).toBeVisible();
});

test("stack: o filtro separa produção de estudo também na lista por extenso", async ({ page }) => {
  await openReady(page, "/");
  const section = page.locator("#stack");
  const names = section.locator(".stack-list").getByRole("heading", { level: 3 });
  await expect(names).toHaveCount(10);
  await settled(section.getByRole("radio").first());
  await section.getByRole("radio", { name: /Aprofundando/ }).check();
  await expect(names.locator("visible=true")).toHaveText(["Cloud: Google Cloud, Vercel e AWS", "Docker", "Terraform (IaC)", "Kubernetes", "Observabilidade"]);
  await section.getByRole("radio", { name: /Em produção/ }).check();
  await expect(names.locator("visible=true")).toHaveCount(7);
  await section.getByRole("radio", { name: /Tudo/ }).check();
  await expect(names.locator("visible=true")).toHaveCount(10);
});
