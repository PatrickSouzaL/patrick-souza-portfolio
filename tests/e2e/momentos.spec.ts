import { expect, type Page, test } from "@playwright/test";
import { approvalQueue, attacks, valueFlow } from "../../content/cases.ts";
import { awsFailover } from "../../content/certifications.ts";
import { contact } from "../../content/contact.ts";
import { disk, folders, machine } from "../../content/disk-report.ts";
import { marks } from "../../content/sections.ts";
import { stack, stackLevels } from "../../content/stack.ts";
import { demoJobs } from "../../content/trampo-demo.ts";
import { ui } from "../../content/ui.ts";
import { formatCents, formatCount } from "../../lib/format.ts";
import { pathBetween } from "../../lib/network.ts";
import { rateJob, startingSettings } from "../../lib/scoring.ts";
import { stackEdges } from "../../lib/stack-edges.ts";
import { center, jump, openReady, phone, settled, watchErrors, zoneButtons } from "./apoio.ts";

/*
 * Um critério de aceite por momento-assinatura: a peça responde ao gesto, a conta fecha e o texto final é o da página.
 * Vale com ou sem placa de vídeo; o que é da cena 3D está em `fundo.spec.ts`.
 */

const sizes = [["computador", { viewport: { width: 1366, height: 768 } }], ["celular", phone(390, 844)]] as const;
const notice = (page: Page) => page.locator(".status-bar[data-notice] .status-message");
const topOf = (page: Page, selector: string) => page.locator(selector).first().evaluate((item) => item.getBoundingClientRect().top + scrollY);
/** Deixa o alvo abaixo da tela, com o código da seção já carregado, para a entrada dele acontecer na rolagem. */
async function approach(page: Page, selector: string) {
  await jump(page, (await topOf(page, selector)) - page.viewportSize()!.height * 1.4);
  await expect.poll(() => page.locator(selector).first().evaluate((item) => Object.keys(item).some((key) => key.startsWith("__reactProps"))), { timeout: process.env.CI ? 60_000 : 15_000 }).toBe(true);
  await page.waitForTimeout(300);
}

for (const [name, options] of sizes) {
  test.describe(name, () => {
    test.use(options);

    test("abertura: as palavras entram uma a uma e terminam inteiras, no lugar", async ({ page }) => {
      await page.goto("/");
      const words = page.locator("h1 .word");
      expect(await words.count()).toBeGreaterThanOrEqual(6);
      await expect
        .poll(() => words.evaluateAll((items) => items.every((item) => getComputedStyle(item).opacity === "1" && item.getAnimations({ subtree: true }).every(({ playState }) => playState === "finished"))))
        .toBe(true);
    });

    test("Trampo.app: mexer em um critério refaz a nota na hora, e o botão devolve os de partida", async ({ page }) => {
      const errors = watchErrors(page);
      await openReady(page, "/");
      const section = page.locator("#trampo-app");
      await settled(section.getByRole("radio").first());
      const said = section.locator("[aria-live]").first();
      const job = demoJobs[0];
      await expect(said).toContainText(`Nota ${job.score} de 100`);
      const harder = { ...startingSettings, seniority: { ...startingSettings.seniority, level: 0 } };
      await center(page, '[data-criterion="seniority"]');
      await section.locator('[data-criterion="seniority"] .ruler').fill("0");
      const { score } = rateJob(job.facts, harder);
      await expect(said).toContainText(`Nota ${score} de 100`);
      await expect.poll(() => section.locator(".trampo-ui [data-score]").textContent()).toBe(String(score));
      await section.getByRole("button", { name: ui.demo.reset }).locator("visible=true").first().click();
      await expect(said).toContainText(`Nota ${job.score} de 100`);
      expect(errors).toEqual([]);
    });

    test("LançaQi: a aprovação soma, a fila anda, e nenhuma tentativa de burlar muda o total", async ({ page }) => {
      test.slow();
      const errors = watchErrors(page);
      await openReady(page, "/");
      const desk = page.locator("#lancaqi .gate-stage");
      const [total, blocked] = [desk.locator(".meters dd").first(), desk.locator(".meters dd").last()];
      await settled(desk.getByRole("button", { name: approvalQueue.approve }));
      const { items } = approvalQueue;
      let sum = 0;
      for (const [index, item] of items.slice(0, 2).entries()) {
        await expect(desk.locator('[data-place="frente"]')).toContainText(item.who);
        await desk.getByRole("button", { name: approvalQueue.approve }).click();
        sum += item.cents;
        await expect(total).toHaveText(formatCents(sum, "pt"), { timeout: 12_000 });
        await expect(desk.locator(".desk-part").first()).toContainText(`${approvalQueue.title}: ${items.length - 2 - index}`, { timeout: 8000 });
      }
      for (const [index, attack] of attacks.entries()) {
        await desk.getByRole("button", { name: attack.label }).click();
        await expect(blocked).toHaveText(String(index + 1), { timeout: 12_000 });
        await expect(desk.locator("output")).toContainText(`${valueFlow[attack.stop]!.layer}:`);
        await expect(total).toHaveText(formatCents(sum, "pt"));
      }
      expect(errors).toEqual([]);
    });

    test("disco: a varredura termina nos números do relatório, e cada pasta abre e fecha", async ({ page }) => {
      await openReady(page, "/");
      const stage = page.locator(".disk-stage");
      await settled(stage.getByRole("button", { name: ui.report.run }));
      await stage.getByRole("button", { name: ui.report.run }).click();
      await expect(stage).toHaveAttribute("data-scanning", "true");
      const files = stage.locator('[data-count="files"]');
      expect(await files.textContent()).not.toBe(formatCount(disk.files, "pt"));
      await expect(stage).toHaveAttribute("data-scanning", "false", { timeout: 15_000 });
      await expect(files).toHaveText(formatCount(disk.files, "pt"));
      await expect(stage.locator('[data-count="time"]')).toHaveText(machine.scan);
      for (const [index, folder] of folders.slice(0, 3).entries()) {
        const chip = stage.locator(".disk-list button").nth(index + 1);
        await chip.click();
        await expect(chip).toHaveAttribute("aria-pressed", "true");
        await expect(stage.locator(".folder-detail")).toContainText(folder.children[0]!.name);
        await expect(stage.locator(".slab").nth(index)).toHaveAttribute("data-on", "true");
      }
      await stage.locator(".disk-list button").first().focus();
      await page.keyboard.press("Escape");
      await expect(stage.locator('.slab[data-on="true"]')).toHaveCount(0);
    });

    test("AWS: derrubar uma zona passa o tráfego para a outra, e restaurar divide de novo", async ({ page }) => {
      await openReady(page, "/");
      const stage = page.locator(".cloud-stage");
      const zones = stage.locator(".zones li");
      const buttons = zoneButtons(page);
      await settled(buttons.first());
      await expect(zones.nth(1)).toContainText("50%");
      await buttons.first().click();
      await expect(zones.first()).toHaveAttribute("data-state", "fora");
      await expect(buttons.nth(1)).toBeDisabled();
      await expect(zones.nth(1)).toContainText("100%", { timeout: 8000 });
      await expect(stage.locator(".cloud-log li")).toHaveCount(awsFailover.events.length, { timeout: 10_000 });
      await buttons.first().click();
      for (const index of [0, 1]) await expect(zones.nth(index)).toContainText("50%");
    });

    test("stack: escolher um nó mostra o caminho dele até a produção, e o filtro reorganiza a rede", async ({ page }) => {
      await openReady(page, "/");
      const stage = page.locator(".graph-stage");
      const chips = stage.locator(".graph-chips li:not([hidden]) button");
      await settled(stage.getByRole("radio").first());
      // Com a cena no ar, no computador, o próprio nó é o botão; sem ela, e no celular, a fileira embaixo.
      const root = page.locator("html");
      await expect(root).toHaveAttribute("data-field", /live|still/, { timeout: 20_000 });
      const drawn = name === "computador" && (await root.getAttribute("data-field")) === "live";
      // O grafo inteiro à vista: com ele pela metade, o nó de baixo fica atrás da barra de estado.
      await center(page, ".graph-view");
      const goal = stack.findIndex(({ id }) => id === "cloud");
      for (const id of ["linux", "postgresql"] as const) {
        const node = stack.findIndex((item) => item.id === id);
        await stage.locator(drawn ? ".graph-node" : ".graph-chips button").nth(node).click();
        await expect(stage.locator(".graph-fact h3")).toHaveText(stack[node]!.name);
        await expect(stage.locator(".route li")).toHaveText(pathBetween(stackEdges, node, goal).map((step) => stack[step]!.short));
      }
      await stage.locator("label", { hasText: stackLevels.aprofundando }).click();
      await expect(chips).toHaveCount(stack.filter(({ levels }) => (levels as readonly string[]).includes("aprofundando")).length);
      await stage.locator("label", { hasText: ui.stack.all }).click();
      await expect(chips).toHaveCount(stack.length);
    });

    test("contato: o convite se digita inteiro, sempre legível, apontar escreve o comando, e a cópia dispara o pacote", async ({ page, context }) => {
      await context.grantPermissions(["clipboard-read", "clipboard-write"]);
      await openReady(page, "/");
      await approach(page, ".invite");
      const typed = page.locator(".invite [data-type]");
      const now = () => typed.evaluateAll((items) => items.map((item) => item.firstElementChild!.textContent!.length).reduce((sum, size) => sum + size, 0));
      const full = await typed.evaluateAll((items) => items.map((item) => item.textContent!.length).reduce((sum, size) => sum + size, 0));
      // Antes de ser digitado o texto já está na página, e já se lê: nada de terminal vazio.
      expect(await now()).toBeLessThan(full);
      for (const rest of await page.locator(".invite-rest").all()) expect(await rest.evaluate((item) => Number(getComputedStyle(item).opacity))).toBeGreaterThanOrEqual(0.65);
      await center(page, ".invite");
      await expect.poll(now, { timeout: 15_000 }).toBe(full);
      const copy = page.locator("#contato").getByRole("button", { name: ui.copy.idle });
      if (name === "computador") {
        await copy.hover();
        await expect(page.locator(".invite-prompt")).toContainText(ui.contact.commands.email);
      }
      await copy.click();
      await expect(page.locator(".invite-sent")).toContainText(ui.contact.sent);
      await expect(notice(page)).toHaveText(ui.contact.notice);
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(contact.email);
    });

    test("transições: o refrão da seção se lê a qualquer momento, com o número certo, e o título sai da máscara sem deixar resto", async ({ page }) => {
      await openReady(page, "/");
      // Tudo o que cada refrão mostrou no caminho, e não só onde ele terminou: a pessoa pode parar no meio.
      await page.evaluate(() => {
        const seen: Record<string, string[]> = {};
        Object.assign(window, { seen });
        for (const line of document.querySelectorAll("main section .eyebrow")) {
          const id = line.closest("section")!.id;
          new MutationObserver(() => (seen[id] ??= []).push(line.textContent!.trim())).observe(line, { characterData: true, childList: true, subtree: true });
        }
      });
      for (const [id, { number, label }] of Object.entries(marks)) {
        await approach(page, `#${id} .eyebrow`);
        await jump(page, (await topOf(page, `#${id} .eyebrow`)) - 160);
        const whole = `${number} — ${label}`;
        await expect(page.locator(`#${id} .eyebrow`), id).toHaveText(whole);
        const seen = await page.evaluate((name) => (window as unknown as { seen: Record<string, string[]> }).seen[name] ?? [], id);
        for (const text of seen) {
          expect(text.startsWith(`${number} — `), text).toBe(true);
          expect([...text].filter((sign, index) => sign !== whole[index]).length, text).toBeLessThanOrEqual(3);
        }
        const title = page.locator(`#${id} h2`).first();
        await expect(title, id).toBeInViewport();
        await expect(title.locator(".title-line, .title-line-mask"), id).toHaveCount(0);
      }
    });
  });
}

test("Trampo.app: a rolagem prende a demonstração e conta os três passos, da ida à volta", async ({ page }) => {
  await openReady(page, "/");
  await center(page, ".demo-pick");
  const stage = page.locator(".demo-stage");
  await settled(page.locator("#trampo-app").getByRole("radio").first());
  const { top, height } = await stage.evaluate((item) => ({ top: item.getBoundingClientRect().top + scrollY, height: item.clientHeight - innerHeight }));
  for (const [share, step] of [[0.08, 0], [0.5, 1], [0.94, 2], [0.08, 0]] as const) {
    await jump(page, top + height * share);
    await expect(stage).toHaveAttribute("data-step", String(step));
    await expect(page.locator(".demo-panel").nth(step)).toHaveCSS("opacity", "1");
    // Presa: a moldura continua no alto da tela enquanto a página anda.
    expect(Math.abs(await page.locator(".demo-frame").evaluate((item) => item.getBoundingClientRect().top))).toBeLessThan(80);
  }
});

test("trajetória: a rolagem leva a câmera pelo cabo e acende um marco de cada vez, até o último", async ({ page }) => {
  await openReady(page, "/");
  await center(page, ".trail-stage");
  const cards = page.locator(".trail-row li");
  const total = await cards.count();
  // O salto chega antes do código da seção, e só depois dele os marcos respondem à rolagem.
  await expect(cards.first()).toHaveAttribute("data-lit", /true|false/, { timeout: 15_000 });
  const { top, height } = await page.locator(".trail").evaluate((item) => ({ top: item.getBoundingClientRect().top + scrollY, height: item.clientHeight - innerHeight }));
  const lit = () => page.locator('.trail-row li[data-lit="true"]').count();
  const seen: number[] = [];
  for (const share of [0, 0.25, 0.5, 0.75, 1]) {
    await jump(page, top + height * share);
    await page.waitForTimeout(150);
    seen.push(await lit());
  }
  expect(seen).toEqual([...seen].sort((a, b) => a - b));
  expect(seen[0]).toBeLessThan(3);
  expect(seen.at(-1)).toBe(total);
  await expect(cards.last()).toBeInViewport();
});

test("contato: os botões são atraídos pelo mouse, de leve, e voltam ao lugar", async ({ page }) => {
  await openReady(page, "/");
  // Quem atrai os botões chega depois da abertura.
  await expect(page.locator("html")).toHaveAttribute("data-planes", "mouse", { timeout: 15_000 });
  const cta = page.locator("#contato .cta");
  await settled(cta);
  const box = (await cta.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.9, box.y + box.height * 0.8, { steps: 4 });
  const pull = () => cta.evaluate((item) => Math.hypot(...["m41", "m42"].map((key) => new DOMMatrix(getComputedStyle(item).transform)[key as "m41"])));
  await expect.poll(pull).toBeGreaterThan(2);
  expect(await pull()).toBeLessThanOrEqual(12);
  await page.mouse.move(2, 2);
  await expect.poll(pull).toBeLessThan(0.05);
});

test("contato: o link de fora abre em outra aba, e o portfólio continua onde estava, com o pacote subindo", async ({ page, context }) => {
  await context.route(/linkedin\.com/, (route) => route.fulfill({ contentType: "text/html", body: "ok" }));
  await openReady(page, "/");
  const cta = page.locator("#contato .cta");
  await settled(cta);
  const [popup] = await Promise.all([context.waitForEvent("page"), cta.click()]);
  await expect(popup).toHaveURL(contact.linkedin);
  expect(await popup.evaluate(() => window.opener)).toBeNull();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator(".invite-sent")).toContainText(ui.contact.sent);
});

test("contato: quem chega pelo menu encontra a seção montada, com o título à vista e o convite já escrito", async ({ page }) => {
  await openReady(page, "/");
  expect(await page.locator('#contato [data-reveal="espera"]').count()).toBeGreaterThan(0);
  await page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Contato" }).click();
  // A seção se monta na partida, e não na chegada: não há instante em que a pessoa a encontre pela metade.
  expect(await page.locator('#contato [data-reveal="espera"]').count()).toBe(0);
  const title = page.getByRole("heading", { level: 2, name: "Vamos conversar" });
  await expect(title).toBeInViewport({ timeout: 15_000 });
  expect(await page.locator(".invite-rest").evaluateAll((items) => items.map((item) => item.textContent).join(""))).toBe("");
  const { top, bottom } = await title.evaluate((item) => item.getBoundingClientRect().toJSON());
  await expect.poll(async () => (await title.boundingBox())!.y).toBeGreaterThan(76);
  expect(bottom - top).toBeGreaterThan(20);
  await expect(page.locator(".channels")).toBeInViewport({ ratio: 0.9 });
});
