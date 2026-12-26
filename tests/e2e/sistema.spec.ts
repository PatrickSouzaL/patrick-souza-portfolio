import { expect, type Page, test } from "@playwright/test";
import { approvalQueue, valueFlow } from "../../content/cases.ts";
import { demoJobs } from "../../content/trampo-demo.ts";
import { ui } from "../../content/ui.ts";
import { center, openReady, phone, settled, walk, withScene, zoneButtons } from "./apoio.ts";

/* O sistema em volta das seções: barra de estado, espinha da página, rastro do cursor, relógio único e provas que se revezam. */

const sizes = [["computador", { viewport: { width: 1366, height: 768 } }], ["celular", phone(390, 844)]] as const;

for (const [name, options] of sizes) {
  test.describe(name, () => {
    test.use(options);

    test("barra de estado: a seção da vez como serviço, a situação e a hora de Belo Horizonte, que anda", async ({ page }) => {
      // Sem placa de vídeo o site troca a cena pela foto, e a barra passa a dizer que está em modo calmo.
      await withScene(page);
      await openReady(page, "/");
      const bar = page.getByRole("complementary", { name: ui.system.label });
      await expect(bar).toBeInViewport({ ratio: 1 });
      await expect(bar).toContainText("início");
      // Com a página já respondendo, o sistema está no ar: nada de "iniciando" na tela.
      await expect(bar).toContainText(ui.system.states.running);
      const now = bar.locator(".status-now");
      await expect(now).toHaveText(name === "celular" ? /^\d{2}:\d{2}$/ : /^\d{2}:\d{2}:\d{2}$/);
      const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
      const expected = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }).format(new Date());
      expect(Math.abs(minutes(await now.innerText()) - minutes(expected)) % (24 * 60 - 1)).toBeLessThanOrEqual(1);
      if (name === "computador") {
        const first = await now.innerText();
        await expect(now).not.toHaveText(first);
        await expect(bar.locator(".status-age")).toHaveText(/^\d+ d \d{2}:\d{2}:\d{2}$/);
      }
      for (const id of ["lancaqi", "aws", "contato"]) {
        await center(page, `#${id} h2`);
        await expect(bar).toContainText(id);
      }
      await page.context().setOffline(true);
      await expect(bar).toContainText(ui.system.states.offline);
      await page.context().setOffline(false);
    });

    test("barra de estado: um aviso por vez, sem cobrir o que já está escrito e sem vazar", async ({ page }) => {
      await openReady(page, "/");
      const drop = zoneButtons(page).first();
      await settled(drop);
      // A cada quadro: quanto cada texto da barra aparece, e se algum passa da borda.
      await page.evaluate(() => {
        const [bar, base, line] = [".status-bar", ".status-base", ".status-message"].map((name) => document.querySelector<HTMLElement>(name)!) as [HTMLElement, HTMLElement, HTMLElement];
        const seen = { most: 0, words: [] as string[], out: 0 };
        Object.assign(window, { seen });
        const opacity = (item: Element) => Number(getComputedStyle(item).opacity);
        const look = () => {
          const shown = opacity(line);
          seen.most = Math.max(seen.most, Math.min(shown, opacity(base)));
          if (shown > 0.05 && seen.words.at(-1) !== line.textContent) seen.words.push(line.textContent!);
          if (line.getBoundingClientRect().right > bar.getBoundingClientRect().right) seen.out += 1;
          requestAnimationFrame(look);
        };
        look();
      });
      const seen = () => page.evaluate(() => (window as unknown as { seen: { most: number; words: string[]; out: number } }).seen);
      // Dois acontecimentos em seguida: o segundo aviso chega com o primeiro ainda na barra.
      await drop.click();
      await expect.poll(async () => (await seen()).words.length, { timeout: 10_000 }).toBe(1);
      await drop.click();
      await expect.poll(async () => (await seen()).words.length, { timeout: 10_000 }).toBeGreaterThanOrEqual(2);
      const { most, words, out } = await seen();
      expect(most, "dois textos ao mesmo tempo").toBeLessThan(0.35);
      expect(new Set(words).size).toBe(words.length);
      expect(out).toBe(0);
      await expect(page.locator(".status-message")).toHaveCSS("text-overflow", "ellipsis");
    });

    test("movimento reduzido: nada em laço, nenhum revezamento, e a barra diz que está em modo calmo", async ({ browser, baseURL }) => {
      const context = await browser.newContext({ ...options, baseURL, reducedMotion: "reduce" });
      const page = await context.newPage();
      await openReady(page, "/");
      await walk(page);
      await expect(page.getByRole("complementary", { name: ui.system.label })).toContainText(ui.system.states.calm.split(", ").at(-1)!);
      expect(await page.evaluate(() => document.getAnimations().filter((item) => item.effect?.getTiming().iterations === Infinity).length)).toBe(0);
      await expect(page.locator(".packet-cursor, .backbone-packet, .status-switch")).toHaveCount(0);
      const before = await page.locator(".project-index").getAttribute("data-turn");
      await center(page, ".project-index");
      await page.waitForTimeout(4500);
      expect(await page.locator(".project-index").getAttribute("data-turn")).toBe(before);
      await context.close();
    });

    test("projetos: a prova se reveza sozinha quando ninguém está na lista", async ({ page }) => {
      await openReady(page, "/");
      await center(page, ".project-index");
      const index = page.locator(".project-index");
      await expect(index).toHaveAttribute("data-live", "sim");
      const turns: string[] = [];
      await expect
        .poll(async () => {
          const turn = (await index.getAttribute("data-turn"))!;
          if (turns.at(-1) !== turn) turns.push(turn);
          return turns.length;
        }, { timeout: 12_000 })
        .toBe(3);
      expect(["0 1 2", "1 2 0", "2 0 1"]).toContain(turns.join(" "));
    });
  });
}

test("espinha da página: um nó por seção, a da vez marcada, e o clique leva até ela", async ({ page }) => {
  await openReady(page, "/");
  const rail = page.getByRole("navigation", { name: ui.system.map });
  const current = rail.locator('a[aria-current="location"]');
  await expect(rail.getByRole("link")).toHaveCount(9);
  await expect(current).toHaveAttribute("href", "#abertura");
  await center(page, "#aws h2");
  await expect(current).toHaveAttribute("href", "#aws");
  await rail.locator('a[href="#lancaqi"]').click();
  await expect(page.getByRole("heading", { level: 2, name: "LançaQi" })).toBeInViewport({ timeout: 15_000 });
  await expect(current).toHaveAttribute("href", "#lancaqi");
});

test("rastro do cursor: segue o mouse, desliga no botão, e a escolha fica guardada", async ({ page }) => {
  await openReady(page, "/");
  const trail = page.locator(".packet-cursor");
  const shown = () => trail.evaluate((box) => [...box.children].filter((item) => Number((item as HTMLElement).style.opacity) > 0.05).length);
  await page.mouse.move(300, 300);
  await page.mouse.move(700, 380, { steps: 12 });
  await expect.poll(shown, { intervals: [20] }).toBeGreaterThan(3);
  // Parado, os pacotes entram no ponteiro e somem.
  await expect.poll(shown).toBe(0);
  const button = page.getByRole("button", { name: ui.system.trail });
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await button.click();
  await expect(trail).toHaveCount(0);
  await page.reload();
  await expect(button).toHaveAttribute("aria-pressed", "false");
  await expect(trail).toHaveCount(0);
});

test.describe("toque", () => {
  test.use(phone(390, 844));
  test("sem mouse não há rastro nem botão para ele", async ({ page }) => {
    await openReady(page, "/");
    await expect(page.locator(".packet-cursor, .status-switch")).toHaveCount(0);
  });
});

test("um só laço de quadros: fundo, rolagem suave, espinha e contagens dividem o relógio do GSAP", async ({ page }) => {
  await withScene(page);
  await page.addInitScript(() => {
    const counter = window as unknown as { asked: number };
    counter.asked = 0;
    const request = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (step) => {
      counter.asked += 1;
      return request(step);
    };
  });
  await openReady(page, "/");
  await expect(page.locator("html")).toHaveAttribute("data-field", "live", { timeout: 60_000 });
  // Enquanto as partes da página ainda chegam há pedidos avulsos. Em repouso, com tudo isso vivo, ninguém abre um laço próprio.
  const share = () =>
    page.evaluate(async () => {
      const counter = window as unknown as { asked: number };
      const frames = 40;
      const [from, begun] = [counter.asked, performance.now()];
      for (let index = 0; index < frames; index += 1) await new Promise((done) => requestAnimationFrame(done));
      // A cada 250ms o GSAP confere a posição da página, no máximo uma vez por quadro. Com a máquina lenta isso pesa na média.
      const checks = Math.min((performance.now() - begun) / 250, frames);
      return (counter.asked - from - frames - checks) / frames;
    });
  // O GSAP pede dois por quadro: o relógio, que é o de todo mundo, e um vazio dele, contra um defeito do Safari.
  await expect.poll(share, { timeout: process.env.CI ? 60_000 : 15_000 }).toBeLessThan(2.3);
});

test("projetos: o ponteiro segura a prova na linha apontada", async ({ page }) => {
  await openReady(page, "/");
  await center(page, ".project-index");
  const index = page.locator(".project-index");
  await index.locator(".rail > li").nth(1).hover();
  await expect(index).toHaveAttribute("data-turn", "1");
  await expect(index).toHaveAttribute("data-held", "true");
  await page.waitForTimeout(4500);
  await expect(index).toHaveAttribute("data-turn", "1");
});

test("Trampo.app: apontar um critério destaca o pedaço da nota que ele deu", async ({ page }) => {
  await openReady(page, "/");
  const section = page.locator("#trampo-app");
  await center(page, ".demo-pick");
  await settled(section.getByRole("radio").first());
  for (const job of demoJobs) {
    await section.getByRole("radio", { name: job.label }).check();
    await section.locator('.criterion[data-criterion="model"]').hover();
    await expect(section.locator('.ui-segment[data-on="true"]')).toHaveCount(1);
    await expect(section.locator('.ui-row[data-row="modelo"]')).toHaveAttribute("data-peek", "true");
  }
  await page.mouse.move(2, 2);
  await expect(section.locator('.ui-segment[data-on="true"]')).toHaveCount(0);
});

test("LançaQi: apontar ou clicar numa camada mostra a regra que ela impõe", async ({ page }) => {
  await openReady(page, "/");
  const step = page.locator(".flow-step").nth(1);
  await settled(page.getByRole("button", { name: approvalQueue.approve }));
  const rule = step.locator(".flow-rule");
  await expect(rule).toHaveText(valueFlow[1].rule);
  await page.mouse.move(2, 2);
  await expect(rule).toHaveCSS("opacity", "0");
  await step.hover();
  await expect(rule).toHaveCSS("opacity", "1");
  await page.mouse.move(2, 2);
  await expect(rule).toHaveCSS("opacity", "0");
  await step.getByRole("button").click();
  await page.mouse.move(2, 2);
  await expect(rule).toHaveCSS("opacity", "1");
  await expect(step.getByRole("button")).toHaveAttribute("aria-pressed", "true");
});

test("disco: apontar uma pasta acende o bloco dela e mostra o que há dentro", async ({ page }) => {
  await openReady(page, "/");
  const stage = page.locator(".disk-stage");
  await settled(stage.getByRole("button", { name: ui.report.run }));
  await center(page, ".disk-stage");
  await expect(stage).toHaveAttribute("data-scanning", "false", { timeout: 15_000 });
  await stage.locator(".disk-list button").nth(4).hover();
  await expect(stage.locator(".slab").nth(3)).toHaveAttribute("data-peek", "true");
  await expect(stage.locator(".folder-detail")).toContainText("ProgramData");
  await page.mouse.move(2, 2);
  await expect(stage.locator('.slab[data-peek="true"]')).toHaveCount(0);
});

test("disco: a telemetria oscila perto do valor do HTML, e as contas não mudam", async ({ page }) => {
  await openReady(page, "/");
  const panel = page.locator("#analise-de-disco [data-ambient]").first();
  await settled(page.getByRole("button", { name: ui.report.run }));
  await center(page, "#analise-de-disco [data-ambient] dl");
  await expect(panel).toHaveAttribute("data-live", "sim");
  const heat = panel.getByText(/^\d+ °C$/);
  const seen = new Set<string>();
  await expect.poll(async () => seen.add((await heat.innerText()).trim()).size, { timeout: 20_000 }).toBeGreaterThan(1);
  for (const value of seen) expect(["40 °C", "41 °C", "42 °C"]).toContain(value);
});

/** Laços do CSS que correm agora: só o que está à vista ou é da barra. */
const loops = (page: Page) =>
  page.evaluate(() =>
    document
      .getAnimations()
      .filter((item) => item.effect?.getTiming().iterations === Infinity && item.playState === "running")
      .map((item) => String((item.effect as KeyframeEffect).target?.className)),
  );

test("laços: em repouso, na página inteira, quase nada se repete pelo CSS", async ({ page }) => {
  await openReady(page, "/");
  await walk(page);
  await page.waitForTimeout(400);
  expect((await loops(page)).length).toBeLessThanOrEqual(3);
});
