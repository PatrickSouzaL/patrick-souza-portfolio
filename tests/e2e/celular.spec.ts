import { expect, type Page, test } from "@playwright/test";
import { folders } from "../../content/disk-report.ts";
import { demoJobs } from "../../content/trampo-demo.ts";
import { ui } from "../../content/ui.ts";
import { allPages, center, expectNoSidewaysScroll, frames, jump, openReady, pages, phone, settled, verdictOf, walk, watchErrors } from "./apoio.ts";

/** Quantas telas a home pode ter. O celular é a versão editada da página: resumo primeiro, detalhe sob demanda. */
const sizes = [
  { width: 360, height: 780, screens: 13.2 },
  { width: 390, height: 844, screens: 11.9 },
  { width: 430, height: 932, screens: 10.7 },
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
      // A fileira que se ajusta ao item da vez ainda pode estar chegando na altura dela.
      await expect.poll(async () => (await page.evaluate(() => document.documentElement.scrollHeight)) / height).toBeLessThanOrEqual(screens);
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

  // Quem mede a página, ou a trava, para a viagem no lugar. Duas vezes antes de ela andar, ou várias no meio do caminho.
  for (const { when, early, late } of [
    { when: "antes do primeiro passo", early: 2, late: 0 },
    { when: "no meio do caminho", early: 0, late: 6 },
  ]) {
    test(`menu: a viagem cortada ${when} recomeça, e chega`, async ({ page }) => {
      await openReady(page, "/");
      await page.evaluate(
        ([early, late]) => {
          const cut = () => scrollTo({ top: scrollY, behavior: "instant" });
          const real = Element.prototype.scrollIntoView;
          let [before, during, last] = [early!, late!, 0];
          Element.prototype.scrollIntoView = function (...options) {
            real.apply(this, options);
            if ((before -= 1) >= 0) cut();
          };
          addEventListener("scroll", () => {
            if (during === 0 || scrollY - last < 300) return;
            [during, last] = [during - 1, scrollY];
            cut();
          });
        },
        [early, late],
      );
      await page.getByRole("button", { name: "Menu" }).tap();
      await page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Stack" }).tap();
      await expect(page.getByRole("heading", { level: 2, name: "Stack e estudos" })).toBeInViewport({ timeout: 15_000 });
    });
  }

  test("a página é medida de novo sem sair do lugar, e nada corta a inércia do dedo", async ({ page }) => {
    await page.addInitScript(() => {
      const moves: string[] = [];
      const real = window.scrollTo.bind(window) as (...to: unknown[]) => void;
      window.scrollTo = (...to: unknown[]) => (moves.push(JSON.stringify(to)), real(...to));
      Object.assign(window, { moves });
    });
    await openReady(page, "/");
    // A foto se revela conforme sobe pela tela. Depois de ela estar pronta, os blocos de cima abrem, e a página cresce muito.
    const photo = page.locator("#sobre .portrait");
    const bring = (centre: number) => photo.evaluate((frame, at) => scrollBy({ top: frame.getBoundingClientRect().top + frame.clientHeight / 2 - innerHeight * at, behavior: "instant" }), centre);
    await bring(1.7);
    await expect(photo).toHaveAttribute("data-armed", "");
    await page.evaluate(() => document.querySelectorAll("details").forEach((item) => (item.open = true)));
    // No meio do caminho dela, a foto está pela metade: só dá certo com as medidas novas.
    await expect
      .poll(async () => {
        await bring(0.81);
        return photo.evaluate((frame) => Number(frame.style.getPropertyValue("--shown")));
      })
      .toBeCloseTo(0.5, 1);
    expect(await page.evaluate(() => (window as unknown as { moves: string[] }).moves)).toEqual([]);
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
      await expect(section.locator("[aria-live]")).toHaveText(`Nota ${job.score} de 100. ${verdictOf(job)}.`);
    }
    for (const [index, name] of (["Critérios", "Vaga", "Nota"] as const).entries()) {
      const tab = bar.getByRole("button", { name });
      await tab.tap();
      await expect(tab).toHaveAttribute("aria-current", "true");
      // Inteira na largura da tela. Na última, a ponta da anterior continua à vista: é o sinal de que a fileira volta.
      await expect.poll(async () => { const box = (await part(index).boundingBox())!; return Math.max(-box.x, box.x + box.width - 390); }).toBeLessThanOrEqual(1);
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

  test("Trampo.app: o anel da nota, as vagas e a barra dividem a mesma tela, e nenhum texto entra no anel", async ({ page }) => {
    await openReady(page, "/");
    const section = page.locator("#trampo-app");
    const ring = section.locator(".hud-ring");
    await settled(section.getByRole("radio").first());
    await jump(page, await section.locator(".demo-head").evaluate((item) => item.getBoundingClientRect().top + scrollY - 96));
    for (const job of demoJobs) {
      await section.locator("label", { hasText: job.label }).tap();
      await expect(ring.locator("[data-score]")).toHaveText(String(job.score));
      for (const piece of [ring, section.locator(".demo-bar"), section.locator('[data-criterion="model"]')]) await expect(piece).toBeInViewport({ ratio: 1 });
    }
    const { left, bottom } = await ring.evaluate((item) => item.getBoundingClientRect().toJSON());
    for (const text of [".demo-title", ".demo-ask"]) {
      const right = await section.locator(text).evaluate((item) => {
        const range = document.createRange();
        range.selectNodeContents(item);
        return range.getBoundingClientRect().right;
      });
      expect(right, text).toBeLessThan(left);
    }
    expect((await section.locator(".demo-pick .choice").first().boundingBox())!.y).toBeGreaterThanOrEqual(bottom);
    // A pergunta visível é a mesma que dá nome ao grupo para o leitor de tela.
    await expect(section.getByRole("group", { name: ui.demo.choose })).toHaveCount(1);
  });

  test("acordeões: fechados na chegada, abertos no toque", async ({ page }) => {
    await openReady(page, "/");
    await walk(page);
    const folds = page.locator("details.fold");
    expect(await folds.count()).toBeGreaterThan(12);
    const open = () => folds.evaluateAll((items) => items.filter((item) => (item as HTMLDetailsElement).open).length);
    expect(await open()).toBe(0);
    const privacy = page.locator("details.fold", { hasText: "Privacidade" }).first();
    const header = privacy.locator("summary");
    // O cabeçalho diz o que há dentro, e o leitor de tela sabe o que ele controla e em que estado está.
    await expect(header).toHaveText(ui.trampo.topics);
    await expect(header).toHaveAttribute("aria-expanded", "false");
    await expect(page.locator(`[id="${await header.getAttribute("aria-controls")}"]`)).toBeAttached();
    await header.tap();
    await expect(header).toHaveAttribute("aria-expanded", "true");
    await expect(privacy.getByText("Perfil e salário nunca vão para a IA.")).toBeVisible();
    // Abrir outro não fecha este.
    const other = page.locator("#lancaqi details.fold").last().locator("summary");
    await other.tap();
    expect(await open()).toBe(2);
    await expect(privacy.getByText("Perfil e salário nunca vão para a IA.")).toBeVisible();
    await header.tap();
    await expect(privacy.getByText("Perfil e salário nunca vão para a IA.")).toBeHidden();
  });

  test("expandir tudo: abre a página inteira para leitura e fecha de novo", async ({ page }) => {
    await openReady(page, "/");
    const button = page.getByRole("button", { name: ui.expand.all });
    await settled(button);
    const before = await page.evaluate(() => document.documentElement.scrollHeight);
    await button.tap();
    const closed = () => page.locator("details.fold").evaluateAll((items) => items.filter((item) => !(item as HTMLDetailsElement).open).length);
    await expect.poll(closed).toBe(0);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight)).toBeGreaterThan(before * 1.4);
    await page.getByRole("button", { name: ui.expand.none }).tap();
    await expect.poll(closed).toBeGreaterThan(12);
  });

  test("LançaQi: a tela real amplia no toque, em tamanho de leitura", async ({ page }) => {
    await openReady(page, "/");
    await page.locator("details.fold", { hasText: ui.lancaqi.shot }).last().locator("> summary").tap();
    const button = page.getByRole("button", { name: /^Ampliar/ });
    await settled(button);
    await button.tap();
    const zoom = page.getByRole("dialog", { name: "Ampliar a tela real" });
    await expect(zoom).toBeInViewport({ ratio: 0.9 });
    const image = zoom.locator("img");
    // Na primeira vez o servidor ainda vai preparar a imagem neste tamanho.
    await expect.poll(() => image.evaluate((item: HTMLImageElement) => item.naturalWidth), { timeout: 20_000 }).toBeGreaterThanOrEqual(1200);
    expect(await image.evaluate((item) => item.clientWidth)).toBeGreaterThanOrEqual(1200);
    await zoom.getByRole("button", { name: "Fechar" }).tap();
    await expect(zoom).toBeHidden();
  });

  test("disco: tocar num bloco do mapa entra na pasta, e a fileira embaixo faz o mesmo", async ({ page }) => {
    await openReady(page, "/");
    const stage = page.locator(".disk-stage");
    await settled(stage.getByRole("button", { name: ui.report.run }));
    await center(page, ".city");
    await expect(stage).toHaveAttribute("data-scanning", "false", { timeout: 15_000 });
    // O nome da pasta que está sendo lida muda o tempo todo, e nenhum deles alarga a tela.
    await stage.getByRole("button", { name: ui.report.run }).tap();
    const widths = await stage.evaluate(async (item: HTMLElement) => {
      const seen = new Set<number>();
      do {
        await new Promise(requestAnimationFrame);
        seen.add(item.offsetWidth);
      } while (item.dataset.scanning === "true");
      return [...seen];
    });
    expect(widths).toHaveLength(1);
    await stage.locator(".slab").first().tap();
    await expect(stage.locator(".slab").first()).toHaveAttribute("data-on", "true");
    await expect(stage.locator(".folder-detail")).toContainText(folders[0].children[0]!.name);
    await stage.locator(".disk-list button").first().tap();
    await expect(stage.locator('.slab[data-on="true"]')).toHaveCount(0);
    await expectNoSidewaysScroll(page);
  });

  test("o que se ajusta ao item da vez já nasce na altura certa: a página não encolhe debaixo de quem lê", async ({ page }) => {
    const names = [".demo-track", ".trail-row"];
    await page.addInitScript((list) => {
      const measure = () => Object.assign(window, { born: list.map((name) => document.querySelector<HTMLElement>(name)!.offsetHeight) });
      addEventListener("DOMContentLoaded", () => void document.fonts.ready.then(measure));
    }, names);
    await openReady(page, "/");
    for (const [index, name] of names.entries()) {
      await page.locator(name).scrollIntoViewIfNeeded();
      await expect(page.locator(name)).toHaveAttribute("style", /height/, { timeout: 15_000 });
      const [born, now] = await page.locator(name).evaluate((item: HTMLElement, place) => [(window as unknown as { born: number[] }).born[place]!, item.offsetHeight], index);
      expect(Math.abs(now! - born!), name).toBeLessThanOrEqual(4);
    }
  });

  test("fileiras: o dedo puxa qualquer uma, no alto, no meio e embaixo", async ({ page }) => {
    await openReady(page, "/");
    await walk(page);
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", x?: number, y?: number) =>
      cdp.send("Input.dispatchTouchEvent", { type, touchPoints: x === undefined || y === undefined ? [] : [{ x, y }] });
    let pulled = 0;
    for (const row of await page.locator(".slider-row, .demo-track, .trail-row").all()) {
      const name = (await row.getAttribute("class"))!;
      if (!(await row.evaluate((item) => item.checkVisibility() && item.scrollWidth > item.clientWidth + 60))) continue;
      for (const part of [0.2, 0.5, 0.8]) {
        await row.evaluate((item) => {
          item.scrollTo({ left: 0, behavior: "instant" });
          const box = item.getBoundingClientRect();
          scrollTo({ top: box.top + scrollY - Math.max((innerHeight - box.height) / 2, 120), behavior: "instant" });
        });
        // O dedo encosta no que está desenhado: a rolagem precisa ter chegado à tela.
        await frames(page, 3);
        await page.waitForTimeout(200);
        // Em cima de um controle deslizante o dedo mexe nele, e não na fileira: o gesto começa ao lado.
        const from = await row.evaluate((item, share) => {
          const box = item.getBoundingClientRect();
          const [x, y] = [Math.min(box.right, innerWidth) - 40, Math.min(box.top + box.height * share, innerHeight - 60)];
          const free = [0, 26, -26, 52].find((step) => !document.elementFromPoint(x, y + step)?.closest('input[type="range"]'));
          return { x, y: y + (free ?? 0) };
        }, part);
        await touch("touchStart", from.x, from.y);
        for (let step = 1; step <= 10; step += 1) await touch("touchMove", from.x - step * 22, from.y);
        await expect.poll(() => row.evaluate((item) => item.scrollLeft), { message: `${name}, a ${part} da altura` }).toBeGreaterThan(40);
        await touch("touchEnd");
      }
      pulled += 1;
    }
    expect(pulled).toBeGreaterThanOrEqual(4);
  });

  test("fileiras: cada uma diz que há mais para o lado, e a régua anda com ela até o fim", async ({ page }) => {
    await openReady(page, "/");
    await walk(page);
    for (const [row, pager] of [[".disk-list", ".disk-stage .pager"], [".graph-chips", ".graph-stage .pager"], [".demo-track", ".demo-pager"]] as const) {
      const list = page.locator(row);
      const thumb = page.locator(`${pager} .pager-track > span`);
      await center(page, row);
      await expect(thumb, row).toBeVisible();
      const place = () => thumb.evaluate((item) => ({ left: item.getBoundingClientRect().left - item.parentElement!.getBoundingClientRect().left, right: item.parentElement!.getBoundingClientRect().right - item.getBoundingClientRect().right }));
      await list.evaluate((item) => item.scrollTo({ left: 0, behavior: "instant" }));
      await expect.poll(async () => (await place()).left, row).toBeLessThan(2);
      expect((await place()).right, row).toBeGreaterThan(20);
      await list.evaluate((item) => item.scrollTo({ left: item.scrollWidth, behavior: "instant" }));
      await expect.poll(async () => (await place()).right, row).toBeLessThan(2);
    }
  });

  test("trajetória: as setas levam de marco em marco, com a posição ao lado, e param nas pontas", async ({ page }) => {
    await openReady(page, "/");
    await center(page, ".trail-head");
    const head = page.locator(".trail-head");
    const [back, next] = [head.getByRole("button", { name: ui.pager.previous }), head.getByRole("button", { name: ui.pager.next })];
    await settled(next);
    const total = await page.locator(".trail-row li").count();
    await expect(head).toContainText(`1/${total}`);
    await expect(back).toHaveAttribute("aria-disabled", "true");
    for (let place = 2; place <= total; place += 1) {
      await next.tap();
      await expect(head).toContainText(`${place}/${total}`);
      await expect(page.locator(".trail-row li").nth(place - 1)).toBeInViewport({ ratio: 0.9 });
    }
    await expect(next).toHaveAttribute("aria-disabled", "true");
    await back.tap();
    await expect(head).toContainText(`${total - 1}/${total}`);
    // Dois toques antes de a fileira parar andam dois marcos: o segundo conta a partir de onde ela vai chegar, mesmo que o
    // aviso de que a viagem anterior acabou só chegue entre um e outro.
    await back.evaluate((button: HTMLButtonElement) => {
      button.click();
      document.querySelector(".trail-row")!.dispatchEvent(new Event("scrollend"));
      button.click();
    });
    await expect(head).toContainText(`${total - 3}/${total}`);
  });

  test("vagas do Trampo.app: as três inteiras na tela, com a nota de cada uma", async ({ page }) => {
    await openReady(page, "/");
    await center(page, ".demo-pick");
    for (const job of demoJobs) {
      const option = page.locator(".demo-pick label", { hasText: job.label });
      await expect(option).toBeInViewport({ ratio: 1 });
      await expect(option).toContainText(String(job.score));
      expect(await option.evaluate((item) => item.scrollWidth <= item.clientWidth + 1)).toBe(true);
    }
  });

  test("trajetória: o marco da vez acende conforme a fileira anda", async ({ page }) => {
    await openReady(page, "/");
    await center(page, ".trail-row");
    const row = page.locator(".trail-row");
    const cards = row.locator("li");
    await expect(cards.first()).toHaveAttribute("data-lit", "true");
    await expect(cards.nth(3)).toHaveAttribute("data-lit", "false");
    await row.evaluate((item) => item.scrollTo({ left: item.scrollWidth, behavior: "instant" }));
    await expect(cards.last()).toHaveAttribute("data-lit", "true");
    await expect(cards.last()).toBeInViewport({ ratio: 0.9 });
  });

  test("sem ponteiro, os botões do contato não saem do lugar", async ({ page }) => {
    await openReady(page, "/");
    const cta = page.locator("#contato .cta");
    await settled(cta);
    await cta.dispatchEvent("pointermove", { pointerType: "touch", clientX: 200, clientY: 200, bubbles: true });
    await page.waitForTimeout(300);
    expect(await cta.evaluate((item) => getComputedStyle(item).transform)).toMatch(/^(none|matrix\(1, 0, 0, 1, 0, 0\))$/);
  });
});
