import { expect, type Page, test } from "@playwright/test";
import { approvalQueue } from "../../content/cases.ts";
import { contact } from "../../content/contact.ts";
import { demoJobs, replay } from "../../content/trampo-demo.ts";
import { jump, openReady, phone, settled, walk, watchErrors } from "./apoio.ts";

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
  test(`tipografia em ${width}px: nada de leitura abaixo de 16px, entrelinha folgada e mono só onde cabe`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    const report = await page.evaluate(() => {
      const small = new Set<string>();
      const tight = new Set<string>();
      const mono = new Set<string>();
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const text = walker.currentNode.textContent?.trim() ?? "";
        const element = walker.currentNode.parentElement!;
        if (!text || !element.checkVisibility() || element.closest("script, svg, .sr-only")) continue;
        const style = getComputedStyle(element);
        const size = parseFloat(style.fontSize);
        const isMono = style.fontFamily.includes("JetBrains");
        if (size < (isMono ? 15 : 16)) small.add(`${size}px ${text.slice(0, 40)}`);
        if (size >= 32 && !isMono && parseFloat(style.lineHeight) / size < 1.08) tight.add(text.slice(0, 40));
        if (isMono && text.length > 32 && !element.closest("pre")) mono.add(text.slice(0, 60));
      }
      const name = getComputedStyle(document.querySelector("h1 > span")!);
      const body = getComputedStyle(document.body);
      return {
        small: [...small],
        tight: [...tight],
        mono: [...mono],
        h1: { size: parseFloat(name.fontSize), ratio: parseFloat(name.lineHeight) / parseFloat(name.fontSize) },
        body: { size: parseFloat(body.fontSize), ratio: parseFloat(body.lineHeight) / parseFloat(body.fontSize), family: body.fontFamily },
      };
    });
    expect(report.small).toEqual([]);
    expect(report.tight).toEqual([]);
    expect(report.mono).toEqual([]);
    expect(report.h1.size).toBeLessThanOrEqual(64);
    expect(report.h1.ratio).toBeGreaterThanOrEqual(1.08);
    expect(report.body.size).toBeGreaterThanOrEqual(16);
    expect(report.body.ratio).toBeCloseTo(1.65, 2);
    expect(report.body.family).toMatch(/^-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text"/);
  });
}

const waiting = (page: Page) => page.locator('[data-reveal="espera"]').count();

test("entrada ao rolar: esconde só o que está fora da tela e mostra tudo no caminho", async ({ page }) => {
  await page.goto("/");
  await expect.poll(() => waiting(page)).toBeGreaterThan(20);
  const onScreen = await page.locator('[data-reveal="espera"]').evaluateAll((items) => items.filter((item) => item.getBoundingClientRect().top < innerHeight).length);
  expect(onScreen).toBe(0);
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
    await expect(section.getByRole("article", { name: job.title })).toBeVisible();
    const popup = section.locator(".trampo-ui").last();
    await expect(popup).toContainText(`Vaga lida da página: ${job.text.length} caracteres.`);
    await expect(popup).toContainText(`${job.score} de 100`);
    await expect(popup).toContainText(job.verdict);
    await expect(popup).toContainText(job.summary);
    await expect(section.locator("[aria-live]")).toHaveText(`Nota ${job.score} de 100. ${job.verdict}.`);
    await expect(section.locator("mark")).toHaveCount("trap" in job ? 1 : 0);
  }
  expect(errors).toEqual([]);
});

test("Trampo.app: rodar de novo refaz a conta e chega sempre à mesma nota", async ({ page }) => {
  await openReady(page, "/");
  const section = page.locator("#trampo-app");
  const again = section.getByRole("button", { name: replay.label }).first();
  const score = section.locator(".trampo-ui [data-score]");
  await settled(again);
  // Guarda cada valor que a nota mostra: a conta tem de recomeçar do zero, e não de um número pronto.
  await score.evaluate((node) => {
    const page = window as unknown as { shown: string[] };
    page.shown = [];
    new MutationObserver(() => page.shown.push(node.textContent!)).observe(node, { childList: true, characterData: true, subtree: true });
  });
  const shown = () => page.evaluate(() => (window as unknown as { shown: string[] }).shown);
  /** A soma pode passar pela nota final antes de terminar: a conta só acabou quando nada muda por um tempo. */
  const finished = async () => {
    const count = (await shown()).length;
    await page.waitForTimeout(400);
    return (await shown()).length === count;
  };
  for (const job of demoJobs) {
    await section.getByRole("radio", { name: job.label }).check();
    await expect.poll(finished).toBe(true);
    const seen = [String(job.score)];
    for (let run = 0; run < 3; run += 1) {
      await expect(score).toHaveText(String(job.score));
      await page.evaluate(() => void ((window as unknown as { shown: string[] }).shown.length = 0));
      await again.click();
      seen.push(String(job.score));
      await expect(again.locator("xpath=preceding-sibling::p")).toHaveText(seen.join(""));
      await expect.poll(finished).toBe(true);
      const values = await shown();
      expect(values.filter((value) => !/^\d+$/.test(value))).toEqual([]);
      expect(values[0]).toBe("0");
      expect(values.at(-1)).toBe(String(job.score));
      expect(values.length).toBeGreaterThan(5);
    }
    const points = await section.locator("[data-points]").allInnerTexts();
    expect(points.reduce((sum, text) => sum + Number(text.replace("−", "-")), 0)).toBe(job.score);
  }
});

test("LançaQi: cada aprovação carimba a despesa da frente, até a fila acabar", async ({ page }) => {
  await openReady(page, "/");
  const flow = page.locator("#lancaqi .approval");
  await settled(flow);
  const front = flow.locator('[data-place="frente"]');
  const left = approvalQueue.items.length - 1;
  await expect(front).toContainText(approvalQueue.items[0].who);
  await expect(flow).toContainText(`${approvalQueue.title}: ${left}`);
  for (const [index, item] of approvalQueue.items.entries()) {
    await expect(front).toContainText(item.kind);
    await expect(front).toContainText(approvalQueue.stamp);
    if (index < left) await flow.getByRole("button", { name: approvalQueue.approve }).click();
  }
  await expect(flow).toContainText(approvalQueue.empty);
  await flow.getByRole("button", { name: approvalQueue.restart }).click();
  await expect(flow).toContainText(`${approvalQueue.title}: ${left}`);
  await expect(front).toContainText(approvalQueue.items[0].kind);
});

test("relatório de disco: abas pelo teclado, código e mapa de pastas", async ({ page }) => {
  await openReady(page, "/cases/analise-de-disco");
  const report = page.getByRole("tab", { name: "Relatório Visual" });
  const code = page.getByRole("tab", { name: "Código PowerShell" });
  await expect(report).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText("WKSTN-LAB-01")).toBeVisible();

  await expect(page.getByRole("button", { name: /^Users/ })).toHaveAttribute("aria-expanded", "true");
  await page.getByRole("button", { name: /^ProgramData/ }).click();
  await expect(page.getByRole("button", { name: /^ProgramData/ })).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByText("Package Cache")).toBeVisible();
  await expect(page.getByText("Downloads")).toHaveCount(0);
  await page.locator(".folder-block").first().click();
  await expect(page.getByRole("button", { name: /^Users/ })).toHaveAttribute("aria-expanded", "true");

  for (const width of [1920, 1440, 1024]) {
    await page.setViewportSize({ width, height: 900 });
    const labels = await page.locator(".folder-label").evaluateAll((items) =>
      items.filter((item) => item.checkVisibility()).map((item) => [item.textContent, item.scrollWidth <= item.clientWidth]),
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

test("stack: o filtro separa produção de estudo, e o cartão mostra o objetivo no hover, no foco e no clique", async ({ page }) => {
  await openReady(page, "/");
  const section = page.locator("#stack");
  const names = section.getByRole("heading", { level: 3 });
  await expect(names).toHaveCount(10);
  await settled(section.getByRole("radio").first());
  await section.getByRole("radio", { name: /Aprofundando/ }).check();
  await expect(names).toHaveText(["Cloud: Google Cloud, Vercel e AWS", "Docker", "Terraform (IaC)", "Kubernetes", "Observabilidade"]);
  await section.getByRole("radio", { name: /Em produção/ }).check();
  await expect(names).toHaveCount(7);
  await section.getByRole("radio", { name: /Tudo/ }).check();
  await expect(names).toHaveCount(10);

  const card = section.locator(".stack-card").nth(1);
  const goal = card.getByText("Objetivo:").locator("..");
  await expect(goal).toHaveCSS("opacity", "0");
  await card.hover();
  await expect(goal).toHaveCSS("opacity", "1");
  await page.mouse.move(2, 2);
  await expect(goal).toHaveCSS("opacity", "0");
  await card.locator("summary").focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(goal).toHaveCSS("opacity", "1");
  await page.mouse.click(2, 300);
  await expect(goal).toHaveCSS("opacity", "0");
  await card.locator("summary").click();
  await page.mouse.move(2, 2);
  await expect(card).toHaveAttribute("open", "");
  await expect(goal).toHaveCSS("opacity", "1");
});

test("contato: copiar o e-mail avisa e copia de verdade", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await openReady(page, "/");
  const section = page.locator("#contato");
  await settled(section.getByRole("button", { name: "Copiar" }));
  await section.getByRole("button", { name: "Copiar" }).click();
  await expect(section.getByRole("button", { name: "Copiado" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(contact.email);
  await expect(section.getByRole("link", { name: "Falar pelo LinkedIn" })).toHaveAttribute("href", contact.linkedin);
});

test("contato: só o botão principal é atraído pelo mouse, de leve, e volta ao lugar", async ({ page }) => {
  await openReady(page, "/");
  const cta = page.locator("#contato .cta");
  await settled(cta);
  const box = (await cta.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.9, box.y + box.height * 0.8, { steps: 4 });
  const pull = () => cta.evaluate((item) => Math.hypot(...(item.style.translate || "0px 0px").split(" ").map(parseFloat)));
  await expect.poll(pull).toBeGreaterThan(2);
  expect(await pull()).toBeLessThan(10);
  await page.mouse.move(2, 2);
  await expect.poll(pull).toBe(0);
});
