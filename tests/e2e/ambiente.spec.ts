import { expect, type Page, test } from "@playwright/test";
import { stackLinks } from "../../content/stack.ts";
import { demoJobs } from "../../content/trampo-demo.ts";
import { jump, openReady, phone, settled, walk, withScene } from "./apoio.ts";

const sizes = [["computador", { viewport: { width: 1366, height: 768 } }], ["celular", phone(390, 844)]] as const;

/** Põe o alvo no meio da tela, onde fica a vez da cena. */
async function center(page: Page, selector: string) {
  // Duas vezes: o código da seção pode chegar no caminho e mudar uma altura.
  for (let turn = 0; turn < 2; turn += 1) {
    await page.locator(selector).first().evaluate((item) => {
      const box = item.getBoundingClientRect();
      scrollTo({ top: box.top + scrollY - Math.max((innerHeight - box.height) / 2, 90), behavior: "instant" });
    });
    await page.waitForTimeout(150);
  }
}

/** Laços em andamento agora. */
const loops = (page: Page) =>
  page.evaluate(() => document.getAnimations().filter((item) => item.effect?.getTiming().iterations === Infinity && item.playState === "running").length);

const hideTab = (page: Page, hidden: boolean) =>
  page.evaluate((value) => {
    Object.defineProperty(document, "hidden", { value, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  }, hidden);

for (const [name, options] of sizes) {
  test.describe(name, () => {
    test.use(options);

    test("uma cena viva por vez, e nenhum laço fora da tela", async ({ page }) => {
      test.slow();
      await openReady(page, "/");
      // Tela por tela, dentro da própria página: a cada parada, quem tem a vez e de quem é cada laço em andamento.
      const stops = await page.evaluate(async () => {
        const found: Array<{ top: number; live: string[]; offScreen: string[] }> = [];
        const frame = () => new Promise((done) => requestAnimationFrame(done));
        for (let top = 0; top < document.documentElement.scrollHeight; top += innerHeight) {
          scrollTo({ top, behavior: "instant" });
          // A vez só troca com a tela desenhada, e quem sai ainda leva meio segundo para apagar. Com a máquina ocupada as
          // duas coisas atrasam: espera o apagar terminar, com um limite para quem ficar preso nele aparecer aqui.
          await frame();
          await frame();
          await new Promise((done) => setTimeout(done, 600));
          const limit = performance.now() + 3000;
          while (document.querySelector('[data-live="fim"]') && performance.now() < limit) await frame();
          const running = document.getAnimations().filter((item) => item.effect?.getTiming().iterations === Infinity && item.playState === "running");
          const scenes = new Set(running.map((item) => (item.effect as KeyframeEffect).target?.closest("[data-live]") ?? document.body));
          found.push({
            top,
            live: [...document.querySelectorAll('[data-live="sim"]')].map((scene) => scene.id || String(scene.className)),
            offScreen: [...scenes].filter((scene) => scene === document.body || scene.getBoundingClientRect().bottom < 0 || scene.getBoundingClientRect().top > innerHeight).map((scene) => String(scene.className)),
          });
        }
        return found;
      });
      expect(stops.filter((stop) => stop.live.length > 1)).toEqual([]);
      expect(stops.filter((stop) => stop.offScreen.length > 0)).toEqual([]);
      expect(new Set(stops.flatMap((stop) => stop.live)).size).toBeGreaterThan(6);
    });

    test("com a aba oculta tudo para, e volta de onde estava", async ({ page }) => {
      await openReady(page, "/");
      await center(page, "#lancaqi .approval");
      await expect(page.locator(".approval")).toHaveAttribute("data-live", "sim");
      await expect.poll(() => loops(page)).toBeGreaterThan(0);
      await hideTab(page, true);
      await expect(page.locator("[data-live]")).toHaveCount(0);
      expect(await loops(page)).toBe(0);
      await hideTab(page, false);
      await expect(page.locator(".approval")).toHaveAttribute("data-live", "sim");
    });

    test("movimento reduzido: nenhuma cena tem a vez, e tudo o que informa está à vista", async ({ browser, baseURL }) => {
      const context = await browser.newContext({ ...options, baseURL, reducedMotion: "reduce" });
      const page = await context.newPage();
      await openReady(page, "/");
      await walk(page);
      await expect(page.locator("[data-live]")).toHaveCount(0);
      await expect(page.locator("[data-wait]")).toHaveCount(0);
      expect(await loops(page)).toBe(0);
      // A camada de enfeite fica apagada; a rede da AWS e a primeira prova dos projetos continuam lá, paradas.
      expect(await page.locator(".ambient").evaluateAll((items) => items.filter((item) => getComputedStyle(item).opacity !== "0").length)).toBe(0);
      await expect(page.locator(".net svg")).toHaveCSS("opacity", "1");
      await expect(page.locator(".proof").first()).toHaveCSS("opacity", "1");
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

test("um só `requestAnimationFrame`: relevo, contagem e ondas dividem o mesmo quadro", async ({ page }) => {
  await withScene(page);
  await page.addInitScript(() => {
    const counter = window as unknown as { worst: number };
    counter.worst = 0;
    const pending = new Set<number>();
    const [request, cancel] = [window.requestAnimationFrame.bind(window), window.cancelAnimationFrame.bind(window)];
    window.requestAnimationFrame = (step) => {
      const id = request((now) => {
        pending.delete(id);
        step(now);
      });
      pending.add(id);
      counter.worst = Math.max(counter.worst, pending.size);
      return id;
    };
    window.cancelAnimationFrame = (id) => {
      pending.delete(id);
      cancel(id);
    };
  });
  await page.goto("/");
  await expect(page.locator(".hero [data-relief]")).toHaveAttribute("data-relief", "live");
  await page.evaluate(() => ((window as unknown as { worst: number }).worst = 0));
  await page.mouse.move(500, 600);
  await page.mouse.move(800, 620, { steps: 30 });
  await center(page, "#trampo-app .demo-track");
  const job = page.locator("#trampo-app").getByRole("radio").nth(1);
  await settled(job);
  await job.check();
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => (window as unknown as { worst: number }).worst)).toBe(1);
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

test("Trampo.app: apontar um critério mostra na barra o pedaço da nota que ele deu", async ({ page }) => {
  await openReady(page, "/");
  const section = page.locator("#trampo-app");
  await center(page, "#trampo-app .demo-track");
  await settled(section.getByRole("radio").first());
  for (const job of demoJobs) {
    await section.getByRole("radio", { name: job.label }).check();
    let sum = 0;
    for (const [dimension, , points] of job.breakdown) {
      const from = Math.max(Math.min(sum, sum + points), 0);
      sum += points;
      if (dimension !== "Senioridade" && dimension !== "Modelo de trabalho") continue;
      await section.locator(`.criterion[data-dimension="${dimension}"]`).hover();
      const lit = section.locator('.ui-segment[data-on="true"]');
      await expect(lit).toHaveCount(1);
      await expect(lit).toHaveCSS("opacity", "1");
      expect(await lit.evaluate((item) => [item.style.left, item.style.width])).toEqual([`${from}%`, `${Math.abs(points)}%`]);
      await expect(section.locator(`.ui-row[data-row="${dimension}"]`)).toHaveAttribute("data-peek", "true");
    }
  }
  await page.mouse.move(2, 2);
  await expect(section.locator('.ui-segment[data-on="true"]')).toHaveCount(0);
});

test("LançaQi: apontar, focar ou clicar numa camada mostra a regra que ela impõe", async ({ page }) => {
  await openReady(page, "/");
  const step = page.locator(".flow-step").nth(1);
  await settled(page.locator(".approval"));
  const rule = step.locator(".flow-rule");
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

test("disco: o bloco acende a linha, a linha acende o bloco, e o rótulo traz tamanho e fatia", async ({ page }) => {
  await openReady(page, "/");
  const map = page.locator(".folder-map");
  await settled(map);
  await center(page, ".folder-map");
  const block = map.locator(".folder-block").nth(1);
  const row = map.locator(".folder-row").nth(1);
  const tip = map.locator(".folder-tip");
  await block.hover();
  await expect(row).toHaveAttribute("data-peek", "true");
  await expect.poll(() => row.locator("button").evaluate((item) => getComputedStyle(item, "::before").opacity)).toBe("1");
  await expect(tip).toHaveCSS("opacity", "1");
  await expect(tip).toHaveText("Program Files61,90 GB · 16%");
  await map.locator(".folder-row").nth(3).locator("button").hover();
  await expect(map.locator(".folder-block").nth(3)).toHaveAttribute("data-peek", "true");
  await expect(tip).toContainText("ProgramData");
  await page.mouse.move(2, 2);
  await expect(tip).toHaveCSS("opacity", "0");
});

test("disco: a telemetria oscila perto do valor do HTML, e as contas não mudam", async ({ page }) => {
  await openReady(page, "/");
  await center(page, "#analise-de-disco [data-ambient] dl");
  const panel = page.locator("#analise-de-disco [data-ambient]").first();
  await expect(panel).toHaveAttribute("data-live", "sim");
  const heat = panel.getByText(/^\d+ °C$/);
  const seen = new Set<string>();
  await expect.poll(async () => seen.add((await heat.innerText()).trim()).size, { timeout: 20_000 }).toBeGreaterThan(1);
  for (const value of seen) expect(["40 °C", "41 °C", "42 °C"]).toContain(value);
  await expect(panel).toContainText("392,85 GB");
});

test("stack: apontar um cartão puxa fios só até quem trabalha com ele", async ({ page }) => {
  await openReady(page, "/");
  const section = page.locator("#stack");
  await settled(section.getByRole("radio").first());
  const card = section.locator(".stack-item", { has: page.getByRole("heading", { name: "Docker", exact: true }) });
  await card.scrollIntoViewIfNeeded();
  await card.hover();
  const partners = stackLinks.filter((pair) => (pair as readonly string[]).includes("docker")).length;
  await expect(section.locator('.stack-item[data-linked="true"]')).toHaveCount(partners);
  await expect(section.locator(".wire-port")).toHaveCount(partners);
  await expect(section.locator(".wires")).toHaveCSS("opacity", "1");
  // O fio só passa pelos vãos: nenhum trecho atravessa um cartão.
  const crossed = await section.locator(".stack-cards").evaluate((list) => {
    const cards = [...list.children].map((item) => item.getBoundingClientRect());
    return [...list.parentElement!.querySelectorAll(".wire")].filter((wire) => {
      const line = wire.getBoundingClientRect();
      return cards.some((box) => line.left < box.right - 2 && line.right > box.left + 2 && line.top < box.bottom - 2 && line.bottom > box.top + 2);
    }).length;
  });
  expect(crossed).toBe(0);
  await page.mouse.move(2, 2);
  await expect(section.locator(".wires")).toHaveCSS("opacity", "0");
});

test("rodapé: a hora é a de Belo Horizonte, anda, e o tempo no ar conta desde o build", async ({ page }) => {
  await openReady(page, "/");
  await jump(page, await page.evaluate(() => document.documentElement.scrollHeight));
  const now = page.locator(".site-clock-now");
  await expect(now).toHaveText(/^\d{2}:\d{2}:\d{2}$/);
  const first = await now.innerText();
  const expected = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }).format(new Date());
  expect(Math.abs(minutes(first) - minutes(expected)) % (24 * 60 - 1)).toBeLessThanOrEqual(1);
  await expect(now).not.toHaveText(first);
  await expect(page.locator(".site-clock-age")).toHaveText(/^\d+ d \d{2}:\d{2}:\d{2}$/);
});

const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
