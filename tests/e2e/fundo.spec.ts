import { expect, type Page, test } from "@playwright/test";
import { PHONE_SHARE, totalTests } from "../../content/suites.ts";
import { brightness, center, hideTab, jump, openReady, pages, phone, settled, swipe, tones, unfold, watchErrors, withScene } from "./apoio.ts";

type Counted = Window & { draws: number; pins: number; pairs: Set<unknown> };

/** Conta os quadros desenhados, com quantos pinos e com quantos programas: cada passagem de uma formação a outra é um. */
async function countDraws(page: Page) {
  await page.addInitScript(() => {
    const counter = window as unknown as Counted;
    Object.assign(counter, { draws: 0, pins: 0, pairs: new Set() });
    const draw = WebGL2RenderingContext.prototype.drawElementsInstanced;
    WebGL2RenderingContext.prototype.drawElementsInstanced = function (...args) {
      counter.draws += 1;
      counter.pins = args[4];
      counter.pairs.add(this.getParameter(this.CURRENT_PROGRAM));
      return draw.apply(this, args);
    };
  });
  const read = <K extends "draws" | "pins">(name: K) => page.evaluate((key) => (window as unknown as Counted)[key], name);
  return { drawn: () => read("draws"), pins: () => read("pins"), pairs: () => page.evaluate(() => (window as unknown as Counted).pairs.size) };
}

const field = (page: Page) => page.locator("html");
const live = (page: Page) => expect(field(page)).toHaveAttribute("data-field", "live", { timeout: process.env.CI ? 60_000 : 15_000 });

/** Quantos testes o relevo diz que estão acesos agora. Em repouso o contador dá lugar ao convite: é zero. */
const lit = (page: Page) =>
  page.locator(".hero-meter").evaluate((meter) => (meter.hasAttribute("data-rest") ? 0 : Number(meter.querySelector(".hero-meter-count")!.textContent!.split(" ")[0]!.replace(/\D/g, ""))));
/** O máximo de pinos que a mão acende de uma vez, até no vaivém mais rápido: ela é uma lanterna, e não um interruptor. */
const LOCAL = totalTests * 0.1;
/** Guarda o maior número que o contador mostrou, sem perder o que passa entre uma pergunta e outra. */
async function watchLit(page: Page) {
  await page.locator(".hero-meter").evaluate((meter) => {
    const seen = window as unknown as { most: number };
    seen.most = 0;
    const count = meter.querySelector(".hero-meter-count")!;
    new MutationObserver(() => (seen.most = Math.max(seen.most, Number(count.textContent!.split(" ")[0]!.replace(/\D/g, ""))))).observe(count, { childList: true, characterData: true, subtree: true });
  });
  return () => page.evaluate(() => (window as unknown as { most: number }).most);
}

test.beforeEach(({ page }) => withScene(page));

test("um fundo só, do alto ao fim da página, com uma formação por seção, e quadro parado se perder o contexto", async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  const field3d = await countDraws(page);
  await page.goto("/");
  await live(page);
  await expect(page.locator("canvas")).toHaveCount(1);
  await expect(page.locator("canvas")).toHaveAttribute("aria-hidden", "true");
  expect(await field3d.pins()).toBe(totalTests);
  for (const stop of ["#trampo-app", "#lancaqi", "#analise-de-disco", "#aws", "#stack", "#sobre", "#contato"]) {
    const before = await field3d.pairs();
    await center(page, `${stop} h2`);
    await expect.poll(() => field3d.pairs(), { message: stop, timeout: process.env.CI ? 60_000 : 10_000 }).toBeGreaterThan(before);
  }
  // Fora do fundo, só o retrato tem um desenho próprio, no lugar exato da foto.
  await expect(page.locator("canvas:not(.portrait canvas)")).toHaveCount(1);

  await page.evaluate(() => document.querySelector("canvas")!.getContext("webgl2")!.getExtension("WEBGL_lose_context")!.loseContext());
  await expect(field(page)).toHaveAttribute("data-field", "still");
  await expect(page.locator("#contato .scene-still img")).toBeVisible();
  expect(errors).toEqual([]);
});

test("sem placa de vídeo, a cena por software é recusada e fica o quadro parado", async ({ page }) => {
  const errors = watchErrors(page);
  // O que o navegador faz numa máquina virtual: recusa quem pede desempenho e atende quem aceita qualquer coisa.
  await page.addInitScript(() => {
    type GetContext = (this: HTMLCanvasElement, type: string, options?: WebGLContextAttributes) => RenderingContext | null;
    const real = HTMLCanvasElement.prototype.getContext as GetContext;
    const software: GetContext = function (type, options) {
      return options?.failIfMajorPerformanceCaveat ? null : real.call(this, type, options);
    };
    HTMLCanvasElement.prototype.getContext = software as typeof HTMLCanvasElement.prototype.getContext;
  });
  await page.goto("/");
  await expect(field(page)).toHaveAttribute("data-field", "still");
  await expect(page.locator(".hero .scene-still img")).toBeVisible();
  // A contagem de testes acesos é do fundo vivo: sem ele, não aparece um zero sem sentido.
  await expect(page.locator(".hero-meter")).toHaveCSS("opacity", "0");
  expect(errors).toEqual([]);
});

test("com a aba oculta nada é desenhado, e a cena volta sozinha", async ({ page }) => {
  const { drawn } = await countDraws(page);
  await page.goto("/");
  await live(page);
  await hideTab(page, true);
  await page.waitForTimeout(200);
  const stopped = await drawn();
  await page.waitForTimeout(600);
  expect(await drawn()).toBeLessThanOrEqual(stopped + 1);
  await hideTab(page, false);
  await expect.poll(drawn).toBeGreaterThan(stopped + 1);
});

test("abertura: parada, a malha fica quieta; só acende em volta do ponteiro, e apaga logo que ele para", async ({ page }) => {
  await page.goto("/");
  await live(page);
  const most = await watchLit(page);
  // Sem ninguém mexer, nenhum pino acende sozinho.
  await page.waitForTimeout(1500);
  expect(await most()).toBe(0);
  await expect(page.locator(".hero-meter-hint")).toHaveCSS("opacity", "1");
  // Um vaivém rápido, que antes acendia a malha inteira.
  for (let turn = 0; turn < 6; turn += 1) await page.mouse.move(turn % 2 ? 300 : 1000, 560 + (turn % 3) * 40, { steps: 8 });
  await expect.poll(most, { timeout: 20_000 }).toBeGreaterThan(0);
  await expect.poll(() => lit(page), { timeout: process.env.CI ? 20_000 : 1_500, intervals: [100] }).toBe(0);
  await page.mouse.down();
  await page.mouse.up();
  await expect.poll(() => lit(page), { timeout: 20_000, intervals: [30] }).toBeGreaterThan(0);
  await expect.poll(() => lit(page), { timeout: 20_000, intervals: [100] }).toBe(0);
  expect(await most()).toBeLessThan(LOCAL);
});

for (const [name, options] of [["computador", {}], ["celular estreito", phone(360, 780)]] as const) {
  test.describe(name, () => {
    test.use(options);

    test("stack: todo nó leva o nome dele, e nenhum nome cobre outro, a dica ou os botões", async ({ page }) => {
      await openReady(page, "/");
      await live(page);
      await center(page, ".graph-view");
      await expect(page.locator(".graph-nodes")).toHaveCSS("opacity", "1", { timeout: 30_000 });
      // Quem não acha lugar espera apagado, e logo os vizinhos viram de lado para ele caber.
      await expect(page.locator(".graph-node[data-shy]")).toHaveCount(0, { timeout: 30_000 });
      const clash = await page.evaluate(() => {
        const named = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)].filter((item) => item.checkVisibility()).map((item) => ({ text: item.innerText.trim().slice(0, 30), box: item.getBoundingClientRect() }));
        const plates = named(".graph-node:not([data-shy]) > span");
        const others = named(".graph-hint, .graph-chips, .graph-filter label");
        return plates.flatMap((plate, index) =>
          [...plates.slice(index + 1), ...others]
            .filter(({ box }) => Math.min(plate.box.right, box.right) - Math.max(plate.box.left, box.left) > 1 && Math.min(plate.box.bottom, box.bottom) - Math.max(plate.box.top, box.top) > 1)
            .map((other) => `${plate.text} em cima de ${other.text}`),
        );
      });
      expect(clash).toEqual([]);
    });
  });
}

test("stack: o nó arrastado vem na mão, puxa a rede e volta ao lugar", async ({ page }) => {
  await openReady(page, "/");
  await live(page);
  await center(page, ".graph-stage");
  const node = page.locator(".graph-node").nth(3);
  await expect(page.locator(".graph-nodes")).toHaveCSS("opacity", "1", { timeout: 30_000 });
  await page.waitForTimeout(400);
  const place = async () => {
    const box = (await node.boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const from = await place();
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x - 120, from.y + 40, { steps: 12 });
  await expect.poll(async () => Math.abs((await place()).x - (from.x - 120)), { timeout: 20_000 }).toBeLessThan(30);
  await page.mouse.up();
  await expect.poll(async () => Math.hypot((await place()).x - from.x, (await place()).y - from.y), { timeout: 20_000 }).toBeLessThan(30);
});

/**
 * Mede o contraste de verdade: fotografa a tela sem as letras e compara a cor de cada texto com o ponto mais claro que
 * há atrás dele, descontado 1% de pixels soltos. É o que garante que o fundo nunca disputa com a leitura.
 */
async function weakest(page: Page) {
  const boxes = await page.evaluate(() => {
    const found: Array<{ text: string; ink: number[]; x: number; y: number; width: number; height: number }> = [];
    // A cor pode vir em `oklab` ou `color-mix`: quem converte é o próprio navegador.
    const paint = new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true })!;
    const inkOf = (color: string) => {
      paint.clearRect(0, 0, 1, 1);
      paint.fillStyle = color;
      paint.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = paint.getImageData(0, 0, 1, 1).data;
      return [r!, g!, b!, a! / 255];
    };
    const walker = document.createTreeWalker(document.querySelector("main")!, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const text = walker.currentNode.textContent!.trim();
      const element = walker.currentNode.parentElement!;
      if (text.length < 2 || !element.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || element.closest(".sr-only, [aria-hidden=true], .trampo-ui, .slab, [disabled]")) continue;
      // Peça chegando ou saindo de cena ainda não é para ler, e a recortada é só do leitor de tela.
      let shown = 1;
      for (let node: Element | null = element; node; node = node.parentElement) {
        const { opacity, clipPath } = getComputedStyle(node);
        shown *= clipPath === "inset(50%)" ? 0 : Number(opacity);
      }
      if (shown < 0.95) continue;
      const range = document.createRange();
      range.selectNodeContents(walker.currentNode);
      const { x, y, width, height } = range.getBoundingClientRect();
      if (y < 76 || y + height > innerHeight - 48 || x < 0 || x + width > innerWidth || width < 4) continue;
      // O que passou por baixo da barra presa está coberto, e ninguém lê.
      const bar = document.elementFromPoint(x + width / 2, y + height / 2)?.closest(".demo-bar");
      if (bar && !bar.contains(element)) continue;
      found.push({ text: text.slice(0, 40), ink: inkOf(getComputedStyle(element).color), x, y, width, height });
    }
    return found;
  });
  // A espinha da página sai da foto: é uma linha na frente de quem entra pela borda, e aqui a conta é do que está atrás da letra.
  const sheet = await page.addStyleTag({ content: "main, main * { color: transparent !important; -webkit-text-fill-color: transparent !important; } main .icon, main svg, .backbone { visibility: hidden !important; }" });
  const png = (await page.screenshot()).toString("base64");
  await sheet.evaluate((node: Element) => node.remove());
  return page.evaluate(
    async ([data, items]) => {
      const image = await createImageBitmap(new Blob([Uint8Array.from(atob(data), (char) => char.charCodeAt(0))], { type: "image/png" }));
      const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
      context.drawImage(image, 0, 0);
      const linear = (value: number) => (value <= 10.31 ? value / 3294.6 : ((value / 255 + 0.055) / 1.055) ** 2.4);
      const light = (r: number, g: number, b: number) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
      return items
        .map(({ text, ink, x, y, width, height }) => {
          const { data: values } = context.getImageData(x, y, Math.max(width, 1), Math.max(height, 1));
          const lights: number[] = [];
          for (let i = 0; i < values.length; i += 4) lights.push(light(values[i]!, values[i + 1]!, values[i + 2]!));
          lights.sort((a, b) => a - b);
          const alpha = ink[3]!;
          const back = lights[Math.floor(lights.length * 0.99)]!;
          const front = light(ink[0]!, ink[1]!, ink[2]!) * alpha + back * (1 - alpha);
          const [high, low] = front > back ? [front, back] : [back, front];
          return { text, ratio: Math.round(((high + 0.05) / (low + 0.05)) * 10) / 10 };
        })
        .sort((a, b) => a.ratio - b.ratio);
    },
    [png, boxes] as const,
  );
}

for (const [name, options] of [["computador", { viewport: { width: 1366, height: 768 } }], ["celular", phone(390, 844)]] as const) {
  test.describe(name, () => {
    test.use(options);

    // As fotos da legibilidade são por amostra: aqui a conta é por texto, em todas as páginas, com tudo aberto.
    test("leitura: atrás de todo texto que passa sobre a cena há a máscara ou um fundo próprio", async ({ page }) => {
      test.slow();
      for (const path of pages) {
        await openReady(page, path);
        await unfold(page);
        const bare = await page.evaluate(() => {
          const paint = new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true })!;
          const solid = (color: string) => {
            paint.clearRect(0, 0, 1, 1);
            paint.fillStyle = color;
            paint.fillRect(0, 0, 1, 1);
            return paint.getImageData(0, 0, 1, 1).data[3]! / 255 > 0.65;
          };
          const found: string[] = [];
          const walker = document.createTreeWalker(document.querySelector("main")!, NodeFilter.SHOW_TEXT);
          while (walker.nextNode()) {
            const text = walker.currentNode.textContent!.trim();
            const element = walker.currentNode.parentElement!;
            if (text.length < 2 || !element.checkVisibility() || element.closest(".sr-only, [aria-hidden=true]")) continue;
            let node: Element | null = element;
            while (node && node.tagName !== "BODY" && !node.hasAttribute("data-quiet")) {
              const { backgroundColor, backgroundImage } = getComputedStyle(node);
              if (solid(backgroundColor) || backgroundImage.includes("gradient")) break;
              node = node.parentElement;
            }
            if (!node || node.tagName === "BODY") found.push(text.slice(0, 50));
          }
          return found;
        });
        expect(bare, path).toEqual([]);
      }
    });

    // Em terços da página, para correrem ao mesmo tempo.
    for (const part of [0, 1, 2]) test(`legibilidade, parte ${part + 1} de 3: o texto tem contraste pleno sobre o fundo vivo`, async ({ page, browser }) => {
      test.slow();
      // O estilo que apaga as letras para a foto não passaria pela CSP.
      const context = await browser.newContext({ ...options, bypassCSP: true, baseURL: test.info().project.use.baseURL });
      const reader = await context.newPage();
      await withScene(reader);
      await reader.goto("/");
      await live(reader);
      const height = await reader.evaluate(() => document.documentElement.scrollHeight);
      const weak: string[] = [];
      const step = options.viewport.height * (name === "celular" ? 0.8 : 1.2);
      for (let top = (height * part) / 3; top < (height * (part + 1)) / 3; top += step) {
        await jump(reader, top);
        await reader.waitForTimeout(process.env.CI ? 2500 : 1100);
        const poor = async () => (await weakest(reader)).filter(({ ratio }) => ratio < 4.5);
        // Uma luz que atravessa a peça, como a da leitura da vaga, dura um instante: só conta o que continua fraco.
        const first = await poor();
        if (first.length === 0) continue;
        await reader.waitForTimeout(1500);
        const names = new Set(first.map(({ text }) => text));
        for (const { text, ratio } of await poor()) if (names.has(text)) weak.push(`${Math.round(top)}: ${ratio} ${text}`);
      }
      expect(weak).toEqual([]);
      await context.close();
      await page.close();
    });
  });
}

test("badge: inclina com o mouse, tem espessura, e o elemento inteiro leva ao Credly", async ({ page }) => {
  await openReady(page, "/");
  const badge = page.getByRole("link", { name: "Verificar AWS Certified Cloud Practitioner no Credly" });
  await expect(badge).toHaveAttribute("href", /^https:\/\/www\.credly\.com\/badges\//);
  await settled(badge);
  await badge.hover({ position: { x: 6, y: 6 } });
  const turned = () => badge.locator(".badge-plate").evaluate((plate) => Math.max(...(plate.style.transform.match(/-?[\d.]+(?=deg)/g) ?? ["0"]).map((angle) => Math.abs(Number(angle)))));
  await expect.poll(turned).toBeGreaterThan(8);
  expect(await turned()).toBeLessThanOrEqual(12);
  await expect(badge.locator(".badge-slice").first()).toHaveCSS("transform", /matrix3d/);
});

test.describe("celular", () => {
  test.use({ ...phone(390, 844), deviceScaleFactor: 3 });

  test("menos pinos, resolução contida: o dedo não mexe na malha, e é a rolagem que acende os testes", async ({ page }) => {
    const { pins } = await countDraws(page);
    await page.goto("/");
    await live(page);
    expect(await pins()).toBe(totalTests / PHONE_SHARE);
    expect(await page.locator("canvas").evaluate((canvas: HTMLCanvasElement) => canvas.width / canvas.clientWidth)).toBeLessThanOrEqual(1.5);
    const most = await watchLit(page);
    await page.touchscreen.tap(200, 560);
    await page.waitForTimeout(700);
    expect(await most()).toBe(0);

    await swipe(page, 374, 680, 330);
    await expect.poll(most, { timeout: 40_000, intervals: [60] }).toBeGreaterThan(totalTests * 0.02);
    // Parou de rolar, a onda se apaga: nenhuma luz fica para trás.
    await expect.poll(() => lit(page), { timeout: 40_000, intervals: [100] }).toBe(0);
    // Uma frente que atravessa o relevo, e nunca ele inteiro aceso, nem no puxão mais rápido.
    expect(await most()).toBeLessThan(totalTests * 0.5);
  });

  test("contato: o relevo aparece embaixo dos canais, e a rolagem até o fim da página o acende", async ({ page }) => {
    test.slow();
    await openReady(page, "/");
    await live(page);
    await center(page, "#contato .channels");
    const end = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    await jump(page, end);
    // A faixa livre entre os canais e o rodapé, sem o botão do sensor.
    const strip = () =>
      page.evaluate(() => {
        const [channels, footer] = ["#contato .channels", "footer"].map((selector) => document.querySelector(selector)!.getBoundingClientRect());
        return { x: 12, y: channels!.bottom + 14, width: 300, height: footer!.top - channels!.bottom - 28 };
      });
    const patience = { timeout: process.env.CI ? 90_000 : 15_000 };
    const now = async () => tones(page, await strip());
    // Texto guardado em acordeão tem medida e não está na tela: contado pela máscara de leitura, ele apagava esta faixa.
    await expect.poll(async () => (await now()).light, patience).toBeGreaterThan(32);
    const still = (await now()).green;
    let most = 0;
    await expect
      .poll(async () => {
        await jump(page, end - 210);
        await page.waitForTimeout(700);
        const pull = swipe(page, 374, 640, 220);
        for (let look = 0; look < 8; look += 1) most = Math.max(most, (await now()).green);
        await pull;
        return most;
      }, patience)
      .toBeGreaterThan(still + 5);
    await expect.poll(async () => (await now()).green, patience).toBeLessThan(still + 2);
  });

  test("Trampo.app: o anel da nota acende até a nota, sem o texto ao lado o apagar", async ({ page }) => {
    await openReady(page, "/");
    await live(page);
    await settled(page.locator("#trampo-app").getByRole("radio").first());
    await jump(page, await page.locator(".demo-head").evaluate((item) => item.getBoundingClientRect().top + scrollY - 130));
    // O lado esquerdo do anel, colado no texto: uma nota de 94 passa por ele, e uma de 7 não chega lá.
    const box = (await page.locator(".hud-ring").boundingBox())!;
    const side = () => brightness(page, { x: box.x + box.width * 0.02, y: box.y + box.height * 0.36, width: box.width * 0.12, height: box.height * 0.28 });
    const patience = { timeout: process.env.CI ? 90_000 : 15_000 };
    await expect.poll(side, patience).toBeGreaterThan(92);
    await page.locator(".demo-pick label").last().tap();
    await expect.poll(side, patience).toBeLessThan(80);
  });
});
