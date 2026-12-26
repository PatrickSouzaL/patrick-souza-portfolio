import { expect, type Locator, type Page, test } from "@playwright/test";
import { ui } from "../../content/ui.ts";
import { ui as english } from "../../content/en/ui.ts";
import { allPages, brightness, center, openReady, phone, settled, unfold, watchErrors, withScene } from "./apoio.ts";

const planes = (page: Page, kind: "mouse" | "toque") => expect(page.locator("html")).toHaveAttribute("data-planes", kind, { timeout: 15_000 });
const live = (page: Page) => expect(page.locator("html")).toHaveAttribute("data-field", "live", { timeout: process.env.CI ? 60_000 : 15_000 });

/** Quanto o plano andou na horizontal, em pixels. */
const shift = (item: Locator) => item.evaluate((node) => Number.parseFloat((node as HTMLElement).style.translate) || 0);
/** O maior ângulo da placa, em graus. */
const angle = (item: Locator) => item.evaluate((node) => Math.max(0, ...((node as HTMLElement).style.transform.match(/-?[\d.]+(?=deg)/g) ?? []).map((value) => Math.abs(Number(value)))));

/** Põe o mouse em cima de um alvo que não para quieto. O `hover` esperaria ele parar. */
async function reach(page: Page, target: Locator) {
  const box = (await target.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
}

/*
 * A cena só é ligada (`withScene`) nos testes que são dela. No CI quem a desenha é o processador, a um ou dois quadros por
 * segundo, e planos, placas e ondas, que não dependem dela, esperariam por cada um.
 */

test("planos: quem está mais perto da câmera anda mais, sempre contra o olhar", async ({ page }) => {
  const errors = watchErrors(page);
  await openReady(page, "/");
  await planes(page, "mouse");
  const [role, name, card] = [".hero-role", ".hero-name", ".hero .lifted > [data-plane='26']"].map((selector) => page.locator(selector).first());
  await page.mouse.move(1340, 380);
  await expect.poll(() => shift(card!)).toBeLessThan(-22);
  const right = await Promise.all([role!, name!, card!].map(shift));
  expect(right[2]!).toBeLessThan(right[1]!);
  expect(right[1]!).toBeLessThan(right[0]!);
  expect(right[0]!).toBeLessThan(-6);
  await page.mouse.move(20, 380);
  await expect.poll(() => shift(card!)).toBeGreaterThan(22);
  expect(errors).toEqual([]);
});

test("placas: entre 4 e 12 graus, com brilho, e voltam ao lugar", async ({ page }) => {
  for (const path of ["/", "/cases/lancaqi"]) {
    await openReady(page, path);
    const limits = await page.locator("[data-tilt]").evaluateAll((items) => items.map((item) => Number((item as HTMLElement).dataset.tilt)));
    expect(limits.length).toBeGreaterThan(0);
    for (const limit of limits) expect(limit).toBeGreaterThanOrEqual(4);
    for (const limit of limits) expect(limit).toBeLessThanOrEqual(12);
  }
  await openReady(page, "/");
  await planes(page, "mouse");
  await center(page, ".stage");
  const plate = page.locator("#projetos [data-tilt='9']");
  const box = (await plate.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
  // Um pouco para dentro da borda: a placa também anda com o plano dela, para longe do mouse.
  await page.mouse.move(box.x + box.width - 70, box.y + 60, { steps: 6 });
  await expect.poll(() => angle(plate)).toBeGreaterThan(5.5);
  expect(await angle(plate)).toBeLessThanOrEqual(12);
  await expect.poll(() => plate.locator(":scope > .sheen").evaluate((node) => Number(getComputedStyle(node).opacity))).toBeGreaterThan(0.8);
  await page.mouse.move(683, 384);
  await expect.poll(() => angle(plate)).toBeLessThan(0.6);
});

test("LançaQi: as quatro camadas chegam empilhadas em profundidade e se separam com a rolagem", async ({ page }) => {
  await openReady(page, "/");
  await planes(page, "mouse");
  const slabs = page.locator("#lancaqi [data-slab]");
  await expect(slabs).toHaveCount(4);
  await expect.poll(() => angle(slabs.last())).toBeGreaterThan(40);
  expect(await slabs.first().evaluate((slab) => getComputedStyle(slab).transformStyle)).toBe("preserve-3d");
  await center(page, ".gate-stage");
  for (let index = 0; index < 4; index += 1) await expect.poll(() => angle(slabs.nth(index))).toBe(0);
  // Apontada, a camada sai da pilha na direção de quem olha.
  await page.locator(".flow-step").nth(2).hover();
  await expect.poll(() => slabs.nth(2).evaluate((slab) => getComputedStyle(slab).translate)).toMatch(/0px 0px \d\d/);
});

test("grafo: arrastar o vazio gira tudo, e a ordem de quem está na frente muda", async ({ page }) => {
  await withScene(page);
  await openReady(page, "/");
  await live(page);
  await center(page, ".graph-stage");
  const nodes = page.locator(".graph-node");
  await settled(page.locator(".graph-stage button").first());
  const read = () => nodes.evaluateAll((items) => items.map((item) => ({ x: item.getBoundingClientRect().x, z: Number((item as HTMLElement).style.zIndex) })));
  await expect.poll(async () => new Set((await read()).map(({ z }) => z)).size).toBeGreaterThan(2);
  const before = await read();
  const box = (await page.locator(".graph-view").boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.35, box.y + box.height - 14);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.35 + 260, box.y + box.height - 20, { steps: 10 });
  await expect.poll(async () => (await read()).filter(({ x }, index) => Math.abs(x - before[index]!.x) > 40).length, { timeout: 20_000 }).toBeGreaterThanOrEqual(4);
  const after = await read();
  await page.mouse.up();
  const order = (list: typeof before) => list.map((item, index) => ({ index, z: item.z })).sort((a, b) => a.z - b.z).map(({ index }) => index).join();
  expect(order(after)).not.toBe(order(before));
});

test("cursor: o anel diz o que dá para fazer em cada lugar, e some com o rastro", async ({ page }) => {
  await withScene(page);
  await openReady(page, "/");
  const ring = page.locator(".pointer-ring");
  await expect(ring).toHaveAttribute("aria-hidden", "true");
  await page.mouse.move(300, 300);
  await page.locator(".site-nav a").first().hover();
  await expect(ring).toHaveAttribute("data-kind", "link");
  await live(page);
  await center(page, ".graph-stage");
  await settled(page.locator(".graph-stage button").first());
  const box = (await page.locator(".graph-view").boundingBox())!;
  await page.mouse.move(box.x + 30, box.y + box.height - 12);
  await expect(ring).toHaveAttribute("data-kind", "orbit");
  await expect(async () => {
    await reach(page, page.locator(".graph-node").nth(4));
    await expect(ring).toHaveAttribute("data-kind", "drag", { timeout: 1000 });
  }).toPass({ timeout: 30_000 });
  await page.getByRole("button", { name: ui.system.trail }).click();
  await expect(ring).toHaveCount(0);
});

test("imagens: a lente abre na captura e a onda passa no selo, e as duas vão embora", async ({ page }) => {
  const errors = watchErrors(page);
  await openReady(page, "/");
  await planes(page, "mouse");
  for (const selector of ["#lancaqi .shot", "#aws .badge-plate"]) {
    const target = page.locator(selector).first();
    await center(page, selector);
    await expect(target).toHaveAttribute("data-lens", /lupa|onda/);
    // A imagem maior é preparada com o navegador ocioso: quem chega antes dela só espera um instante.
    await expect(async () => {
      await page.mouse.move(4, 400);
      await target.hover();
      await expect(target.locator("canvas.lens")).toBeAttached({ timeout: process.env.CI ? 5_000 : 700 });
    }).toPass({ timeout: process.env.CI ? 60_000 : 15_000 });
    await expect(target).toHaveAttribute("data-through", "");
    // O mouse descansa até a onda acabar e o desenho parar. Ao sair, a lente ainda tem de fechar.
    await page.waitForTimeout(1600);
    await page.mouse.move(4, 400);
    await expect(page.locator("canvas.lens")).toHaveCount(0, { timeout: process.env.CI ? 60_000 : 5_000 });
    await expect(target.locator("img")).toHaveCSS("opacity", /^(1|0\.9)$/);
  }
  expect(errors).toEqual([]);
});

test("troca de estado: a onda passa pelo painel e não deixa filtro nenhum", async ({ page }) => {
  await page.clock.install();
  await openReady(page, "/");
  await center(page, ".demo-pick");
  const choice = page.locator(".demo-pick label").nth(2);
  await settled(choice);
  const panels = page.locator(".demo-panel > div");
  const filters = () => panels.evaluateAll((items) => items.map((item) => (item as HTMLElement).style.filter).join(""));
  // Daqui em diante o relógio é do teste: sem placa de vídeo um quadro demora mais que a onda, e ela passaria entre dois.
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 10_000);
  await choice.click();
  await expect
    .poll(async () => {
      await page.clock.runFor(60);
      return filters();
    })
    .toContain("#onda");
  await page.clock.runFor(1500);
  expect(await filters()).toBe("");
});

test("retrato: ganha volume, e a foto da página continua lá, com o texto dela", async ({ page }) => {
  const errors = watchErrors(page);
  await openReady(page, "/");
  await center(page, "#sobre h2");
  const portrait = page.locator(".portrait");
  await expect(portrait).toHaveAttribute("data-developed", "", { timeout: 15_000 });
  await expect(portrait.locator("canvas")).toHaveAttribute("aria-hidden", "true");
  await expect(portrait.getByRole("img")).toHaveAttribute("alt", /Patrick Souza/);
  expect(errors).toEqual([]);
});

test("janela aberta por cima: o fundo recua, e volta quando ela fecha", async ({ page }) => {
  await withScene(page);
  await openReady(page, "/");
  await live(page);
  await planes(page, "mouse");
  const relief = () => brightness(page, { x: 480, y: 460, width: 320, height: 220 });
  // O véu anda com os quadros da cena, e sem placa de vídeo eles são poucos por segundo.
  const patience = { timeout: process.env.CI ? 60_000 : 10_000 };
  await page.keyboard.press("Control+k");
  await expect(page.locator("dialog.terminal")).toBeVisible();
  await expect(page.locator("dialog.terminal")).toHaveCSS("box-shadow", /rgba?\(0, 0, 0/);
  await expect.poll(relief, patience).toBeLessThan(20);
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog.terminal")).toBeHidden();
  await expect.poll(relief, patience).toBeGreaterThan(34);
});

test.describe("toque", () => {
  test.use(phone(390, 844));

  /** Um dedo de verdade, que desce em cima da cena, puxa a página e fica na tela. Devolve como tirá-lo. */
  async function pull(page: Page, x: number, y: number, by: number) {
    const touch = await page.context().newCDPSession(page);
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    for (let step = 1; step <= 12; step += 1) await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y - (by * step) / 12 }] });
    return () => touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  }

  test("a página é um plano só: o dedo rola, e nenhuma peça sai do lugar nem ocupa camada própria", async ({ page }) => {
    await openReady(page, "/");
    await planes(page, "toque");
    await expect(page.locator(".pointer-ring, .packet-cursor")).toHaveCount(0);
    const lift = await pull(page, 200, 600, 280);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(180);
    const pieces = page.locator("[data-plane], [data-tilt], [data-magnet], [data-depth], [data-rise]");
    expect(await pieces.count()).toBeGreaterThan(20);
    expect(await pieces.evaluateAll((items) => items.filter((item) => (item as HTMLElement).style.transform || (item as HTMLElement).style.translate || getComputedStyle(item).willChange !== "auto").length)).toBe(0);
    await lift();
    // Nada segura o gesto: em qualquer lugar da cena a rolagem é do navegador.
    const held = await page.locator("canvas, .hero, .stage, .gate-stage, .cloud-view, .graph-view, .graph-node, .portrait, .badge-link, [data-lens], [data-tilt]").evaluateAll((items) => items.map((item) => getComputedStyle(item).touchAction).filter((value) => value !== "auto"));
    expect(held).toEqual([]);
  });

  const leaning = ["aws", "stack", "contato"];
  /** Passa pelas três cenas do sensor, como quem rola: é chegar perto que traz o código de cada uma, e o botão com ele. */
  async function meetSensor(page: Page, name: string) {
    for (const id of leaning) {
      await center(page, `#${id}`);
      await expect(page.locator(`#${id}`).getByRole("button", { name })).toHaveCount(1);
    }
  }

  test("inclinar o aparelho: só nas três cenas que ganham com isso, com um toque só, e vale para as outras", async ({ page }) => {
    test.slow();
    await withScene(page);
    await page.addInitScript(() => {
      const heard: string[] = [];
      Object.assign(window, { heard });
      const listen = window.addEventListener;
      window.addEventListener = function (this: Window, ...args: Parameters<typeof listen>) {
        if (args[0].startsWith("device")) heard.push(args[0]);
        return listen.apply(this, args);
      } as typeof listen;
    });
    await openReady(page, "/");
    await live(page);
    const { label } = ui.system.tilt;
    await meetSensor(page, label);
    for (const id of ["inicio", "projetos", "trampo-app", "lancaqi", "analise-de-disco", "sobre"]) await expect(page.locator(`#${id}`).getByRole("button", { name: label })).toHaveCount(0);
    expect(await page.evaluate(() => (window as unknown as { heard: string[] }).heard)).toEqual([]);

    const device = await page.context().newCDPSession(page);
    const hold = (gamma: number) => device.send("DeviceOrientation.setDeviceOrientationOverride", { alpha: 0, beta: 40, gamma });
    await hold(0);
    await page.locator("#aws").getByRole("button", { name: label }).click();
    for (const id of leaning) await expect(page.locator(`#${id}`).getByRole("button", { name: label })).toHaveAttribute("aria-pressed", "true");

    await center(page, ".graph-view");
    const nodes = () => page.locator(".graph-node").evaluateAll((items) => items.map((item) => item.getBoundingClientRect().x));
    await page.waitForTimeout(900);
    const before = await nodes();
    await hold(26);
    await expect.poll(async () => Math.max(...(await nodes()).map((x, index) => Math.abs(x - before[index]!))), { timeout: 20_000 }).toBeGreaterThan(24);
    await page.locator("#stack").getByRole("button", { name: label }).click();
    await expect(page.locator("#contato").getByRole("button", { name: label })).toHaveAttribute("aria-pressed", "false");
  });

  test("aparelho sem sensor: o botão avisa e sai de todas, e nada mais muda", async ({ page }) => {
    test.slow();
    await withScene(page);
    await openReady(page, "/en");
    await live(page);
    const { label, none } = english.system.tilt;
    const tilt = page.getByRole("button", { name: label });
    await meetSensor(page, label);
    await expect(tilt).toHaveCount(3);
    await page.locator("#stack").getByRole("button", { name: label }).click();
    await expect(tilt).toHaveCount(0);
    await expect(page.locator(".status-bar")).toContainText(none);
  });
});

test.describe("movimento reduzido", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  for (const path of allPages.filter((item) => !item.endsWith("/lab")))
    test(`${path}: tudo no lugar, sem plano, placa, lente ou cursor`, async ({ page }) => {
      await page.goto(path);
      await unfold(page);
      await page.waitForTimeout(600);
      expect(await page.locator("html").getAttribute("data-planes")).toBeNull();
      await expect(page.locator(".pointer-ring, .packet-cursor, .lens, .portrait canvas, .wave-source")).toHaveCount(0);
      const moved = await page
        .locator("[data-plane], [data-tilt], [data-slab], [data-magnet]")
        .evaluateAll((items) => items.filter((item) => (item as HTMLElement).style.transform || (item as HTMLElement).style.translate).length);
      expect(moved).toBe(0);
    });
});
