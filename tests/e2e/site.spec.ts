import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { contact } from "../../content/contact.ts";
import { folders } from "../../content/disk-report.ts";
import { en } from "../../content/en/index.ts";
import { pt } from "../../content/index.ts";
import { decodePhone } from "../../lib/phone.ts";
import { allPages, expectNoSidewaysScroll, openReady, phone, settled, walk, watchErrors } from "./apoio.ts";

const digits = decodePhone(contact.phone.payload);

for (const path of allPages) {
  test(`${path}: axe sem violação, console limpo e sem rolagem lateral`, async ({ browser, baseURL }) => {
    // O axe não olha o que está invisível: antes de cada passada, a página é percorrida até o fim.
    const context = await browser.newContext({ baseURL, reducedMotion: "reduce" });
    const page = await context.newPage();
    const errors = watchErrors(page);
    await page.goto(path);
    for (const width of [360, 768, 1366, 1920]) {
      await page.setViewportSize({ width, height: 800 });
      await expectNoSidewaysScroll(page);
    }
    const violations: string[] = [];
    for (const width of [1366, 375]) {
      await page.setViewportSize({ width, height: 800 });
      await walk(page);
      // O que só existe em outra largura não conta: ele espera a vez dele, fora da página.
      const waiting = () => page.locator('[data-reveal="espera"]').evaluateAll((items) => items.filter((item) => item.checkVisibility()).map((item) => `${item.closest("section")?.id}: ${item.textContent?.slice(0, 40)}`));
      await expect.poll(waiting).toEqual([]);
      // Fechado, o conteúdo do acordeão não seria conferido.
      await page.evaluate(() => document.querySelectorAll("details").forEach((item) => (item.open = true)));
      await page.waitForTimeout(400);
      const report = await new AxeBuilder({ page }).analyze();
      violations.push(...report.violations.map((item) => `${width}px ${item.id}: ${item.nodes[0]?.html}`));
    }
    expect(violations).toEqual([]);
    expect(errors).toEqual([]);
    await context.close();
  });

  test(`${path}: um só título principal e links internos válidos`, async ({ page, request }) => {
    await page.goto(path);
    await expect(page.locator("h1")).toHaveCount(1);
    const hrefs = await page.locator('a[href^="/"]').evaluateAll((links) => [...new Set(links.map((link) => link.getAttribute("href")!))]);
    for (const href of hrefs) {
      const response = await request.get(href);
      expect(response.status(), href).toBe(200);
      const anchor = href.split("#")[1];
      if (anchor) expect(await response.text(), href).toContain(`id="${anchor}"`);
    }
  });
}

test("endereço inexistente responde 404 com saída", async ({ page }) => {
  expect((await page.goto("/nao-existe"))?.status()).toBe(404);
  await expect(page.getByRole("link", { name: "Voltar ao início" })).toBeVisible();
});

test("âncora malformada ou que não existe: a página abre inteira, sem erro", async ({ page }) => {
  const errors = watchErrors(page);
  for (const hash of ["#%", "#%E0%A4%A", "#nao-existe"]) {
    // Entre dois endereços que só mudam depois do `#`, o navegador não abre a página de novo.
    await page.goto("about:blank");
    await openReady(page, `/${hash}`);
    await expect(page.locator("h1"), hash).toContainText("Patrick Souza");
  }
  expect(errors).toEqual([]);
});

for (const [name, options] of [["computador", { viewport: { width: 1366, height: 768 } }], ["celular", phone(390, 844)]] as const) {
  test.describe(`sem JavaScript, ${name}`, () => {
    test.use({ ...options, javaScriptEnabled: false });
    test("o conteúdo inteiro está no HTML, visível e ao alcance", async ({ page }) => {
      await page.goto("/");
      for (const heading of await page.locator("h1, h2").all()) await expect(heading).toBeVisible();
      await expect(page.getByRole("link", { name: contact.email })).toBeVisible();
      const hidden = await page.locator("[data-reveal]").evaluateAll((items) => items.filter((item) => getComputedStyle(item).opacity !== "1").length);
      expect(hidden).toBe(0);
      await expect(page.locator(".trampo-ui [data-score]")).toHaveText("94");
      // O quadro parado do fundo faz o papel da cena, e as peças de cada seção já chegam montadas.
      await expect(page.locator(".hero .scene-still img")).toBeVisible();
      // O que só funciona com script não fica na tela prometendo o que não faz.
      await expect(page.locator(".status-bar")).toBeHidden();
      await expect(page.locator('[aria-haspopup="dialog"]')).toBeHidden();
      await expect(page.locator(".slab")).toHaveCount(folders.length);
      await expect(page.locator(".trail-row li").last()).toBeAttached();
      // Sem script as abas não trocam: relatório e código aparecem em sequência. No celular, dentro do acordeão deles.
      if (name === "celular") await page.locator("details.fold", { hasText: "Get-MachineHealth" }).locator("> summary").click();
      await expect(page.getByText("WKSTN-LAB-01")).toBeVisible();
      await expect(page.getByText("function Get-MachineHealth")).toBeVisible();
      await expectNoSidewaysScroll(page);
      // O acordeão é nativo: no computador já vem aberto, e no celular abre com um toque.
      const privacy = page.locator("details.fold", { hasText: "Privacidade" }).first();
      if (name === "celular") await privacy.locator("summary").click();
      await expect(privacy.getByText("Perfil e salário nunca vão para a IA.")).toBeVisible();
      await page.goto("/lab");
      await expect(page.getByText("function Get-LocalDiskUsage")).toBeVisible();
    });
  });
}

test("código do Lab: cada linha do arquivo ocupa uma linha só na tela, igual ao original", async ({ page }) => {
  for (const [path, { snippets }] of [["/lab", pt.lab], ["/en/lab", en.lab]] as const) {
    await page.goto(path);
    const blocks = page.locator("pre.code");
    await expect(blocks).toHaveCount(snippets.length);
    for (const [index, { file }] of snippets.entries()) {
      const source = readFileSync(`content/lab/${file}`, "utf8").replace(/^\uFEFF/, "").trimEnd().split(/\r?\n/);
      const rows = await blocks.nth(index).locator(".code-line").evaluateAll((lines) => lines.map((line) => ({ text: line.textContent, height: line.getBoundingClientRect().height })));
      expect(rows.map((row) => row.text), file).toEqual(source);
      expect(Math.max(...rows.map((row) => row.height)), file).toBeLessThan(30);
    }
  }
});

test("carga: o código de cada seção só chega depois da abertura, e nada é buscado duas vezes", async ({ page }) => {
  const files: string[] = [];
  page.on("response", (response) => response.url().endsWith(".js") && files.push(new URL(response.url()).pathname));
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-field", /live|still/, { timeout: 60_000 });
  const first = files.length;
  await walk(page);
  await page.waitForLoadState("networkidle");
  expect(files.length).toBeGreaterThan(first);
  expect(new Set(files).size).toBe(files.length);
});

test("ilhas: depois de ir ao Lab e voltar, o primeiro clique já vale", async ({ page }) => {
  await openReady(page, "/");
  await page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Lab" }).click();
  await expect(page).toHaveURL(/\/lab$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  const radio = page.locator("#stack").getByRole("radio", { name: /Aprofundando/ });
  await radio.scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  await page.locator("#stack label", { hasText: "Aprofundando" }).click();
  await expect(radio).toBeChecked();
  await expect(page.locator("#stack .stack-list").getByRole("heading", { level: 3 })).toHaveCount(5);
});

test("telefone: fora do HTML, aparece só depois do clique", async ({ page, context, request }) => {
  await context.route(/wa\.me/, (route) => route.fulfill({ body: "ok" }));
  const html = await (await request.get("/")).text();
  expect(html.includes(digits) || html.includes(digits.slice(4)) || /wa\.me|tel:/.test(html)).toBe(false);

  await page.goto("/");
  await settled(page.getByRole("button", { name: "Chamar no WhatsApp" }));
  await page.getByRole("button", { name: "Chamar no WhatsApp" }).click();
  // O primeiro clique mostra o número, e o foco vai com ele. O segundo abre a conversa em outra aba: o portfólio não sai do lugar.
  const link = page.getByRole("link", { name: /^WhatsApp/ });
  await expect(link).toBeFocused();
  expect(context.pages()).toHaveLength(1);
  const popup = context.waitForEvent("page");
  await link.click();
  expect(new URL((await popup).url()).pathname === `/${digits}`).toBe(true);
  await expect(page).toHaveURL(/\/$/);
});

test("links de fora: todos abrem em outra aba, sem levar o endereço de onde a pessoa estava, e avisam quem ouve", async ({ page }) => {
  for (const path of allPages) {
    await page.goto(path);
    const hint = path.startsWith("/en") ? en.ui.newTab : pt.ui.newTab;
    const wrong = await page.locator('a[href^="http"]').evaluateAll(
      (links, words) =>
        links
          .filter((link) => (link as HTMLAnchorElement).origin !== location.origin)
          .filter((link) => link.getAttribute("target") !== "_blank" || !/noopener/.test(link.getAttribute("rel") ?? "") || !/noreferrer/.test(link.getAttribute("rel") ?? "") || !(link.getAttribute("aria-label") ?? link.textContent!).includes(words))
          .map((link) => link.getAttribute("href")),
      hint,
    );
    expect(wrong, path).toEqual([]);
  }
});

test("terminal: teclado do começo ao fim, foco volta à origem", async ({ page }) => {
  const errors = watchErrors(page);
  await openReady(page, "/");
  const origin = page.getByRole("link", { name: "Ver os projetos" });
  const dialog = page.getByRole("dialog");

  for (const close of ["Escape", "Control+k", "botão"]) {
    await origin.focus();
    await page.keyboard.press("Control+k");
    await expect(page.getByRole("textbox", { name: "Comando" })).toBeFocused();
    if (close === "botão") await page.getByRole("button", { name: "Fechar" }).click();
    else await page.keyboard.press(close);
    await expect(dialog).toHaveCount(0);
    await expect(origin).toBeFocused();
  }

  await page.keyboard.press("Control+k");
  await page.keyboard.type("whoami");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("log")).toContainText("Patrick Souza");
  await page.keyboard.type("__proto__");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("log")).toContainText("Comando não encontrado: __proto__");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await expect(page.getByRole("textbox")).toHaveValue("whoami");
  await page.getByRole("textbox").fill("x".repeat(200));
  await expect(page.getByRole("textbox")).toHaveValue("x".repeat(64));

  await page.getByRole("button", { name: "contact" }).click();
  expect((await page.getByRole("log").innerText()).includes(digits.slice(4))).toBe(false);
  expect((await new AxeBuilder({ page }).include("dialog").analyze()).violations).toEqual([]);

  // O foco não escapa do diálogo.
  for (let i = 0; i < 25; i += 1) {
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => document.activeElement === document.body || Boolean(document.activeElement?.closest("dialog")))).toBe(true);
  }
  expect(errors).toEqual([]);
});

test("teclado: todo elemento focável mostra o foco", async ({ page }) => {
  test.slow();
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Pular para o conteúdo" })).toBeFocused();
  await expect(page.getByRole("link", { name: "Pular para o conteúdo" })).toBeInViewport();

  const total = await page.locator("a[href], button, summary, input, [tabindex='0']").evaluateAll(
    (items) => items.filter((item) => item.checkVisibility()).length,
  );
  const seen = new Set<string>();
  for (let i = 0; i < total + 12; i += 1) {
    const focus = await page.evaluate(() => {
      const element = document.activeElement;
      if (!element || element === document.body) return null;
      const style = getComputedStyle(element);
      return { id: element.outerHTML.slice(0, 200), outline: `${style.outlineStyle} ${style.outlineWidth} ${style.outlineColor}` };
    });
    if (focus) {
      expect(focus.outline, focus.id).toBe("solid 2px rgb(0, 229, 153)");
      seen.add(focus.id);
    }
    await page.keyboard.press("Tab");
  }
  expect(seen.size).toBeGreaterThan(50);
});

test("simulação do LançaQi: o valor forjado não muda o gravado", async ({ page }) => {
  await openReady(page, "/cases/lancaqi");
  const output = page.locator("output");
  await expect(output).toContainText("5,66");
  await page.getByLabel("Valor que o navegador envia").fill("9999");
  await expect(output).toContainText("5,66");
  await expect(output).toContainText("foram ignorados");
  await page.getByLabel(/^Carro/).check();
  await expect(output).toContainText("10,44");
  await page.getByLabel("Distância em km").fill("");
  await expect(output).toContainText("0,00");
});
