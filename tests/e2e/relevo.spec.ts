import { expect, type Page, test } from "@playwright/test";
import { PHONE_SHARE, totalTests } from "../../content/suites.ts";
import { jump, openReady, phone, settled, watchErrors, withScene } from "./apoio.ts";

type Place = "abertura" | "contato";
type Counted = Window & { draws: Record<string, number>; pins: number };

/** Conta os quadros desenhados por cena, e com quantos pinos. */
async function countDraws(page: Page) {
  await page.addInitScript(() => {
    const counter = window as unknown as Counted;
    counter.draws = {};
    const draw = WebGL2RenderingContext.prototype.drawElementsInstanced;
    WebGL2RenderingContext.prototype.drawElementsInstanced = function (...args) {
      const place = (this.canvas as HTMLCanvasElement).closest("section")?.id || "abertura";
      counter.draws[place] = (counter.draws[place] ?? 0) + 1;
      counter.pins = args[4];
      return draw.apply(this, args);
    };
  });
  return {
    of: (place: Place) => page.evaluate((name) => (window as unknown as Counted).draws[name] ?? 0, place),
    pins: () => page.evaluate(() => (window as unknown as Counted).pins),
  };
}

/** Finge que a aba saiu da frente ou voltou: a cena para e recomeça. */
const hideTab = (page: Page, hidden: boolean) =>
  page.evaluate((value) => {
    Object.defineProperty(document, "hidden", { value, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  }, hidden);

/** Lê vários recortes de uma foto só, com a cena parada: sem placa de vídeo, como no CI, fotografar em movimento leva segundos. */
async function pixels(page: Page, clips: Array<{ x: number; y: number; width: number; height: number }>) {
  await hideTab(page, true);
  const png = (await page.screenshot()).toString("base64");
  await hideTab(page, false);
  return page.evaluate(
    async ([data, areas]) => {
      const bytes = Uint8Array.from(atob(data), (char) => char.charCodeAt(0));
      const image = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
      const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
      context.drawImage(image, 0, 0);
      const scale = image.width / innerWidth;
      return areas.map(({ x, y, width, height }) => {
        const { data: values } = context.getImageData(x * scale, y * scale, width * scale, height * scale);
        let brightest = 0;
        let green = 0;
        for (let i = 0; i < values.length; i += 4) {
          const [r, g, b] = [values[i]!, values[i + 1]!, values[i + 2]!];
          brightest = Math.max(brightest, r, g, b);
          if (g > 60 && g > r * 1.6) green += 1;
        }
        return { brightest, green };
      });
    },
    [png, clips] as const,
  );
}

/** Quantos pixels verdes há no recorte. */
const greenIn = async (page: Page, clip: { x: number; y: number; width: number; height: number }) => (await pixels(page, [clip]))[0]!.green;

const hero = ".hero [data-relief]";
/** Sem placa de vídeo a cena roda a poucos quadros por segundo: tempo de sobra, e um segundo de movimento entre uma foto e outra. */
const patience = { timeout: 60_000, intervals: [1000] };

test.beforeEach(({ page }) => withScene(page));

test("a cena liga, só uma roda por vez, e volta ao pôster se perder o contexto", async ({ page }) => {
  const errors = watchErrors(page);
  const draws = await countDraws(page);
  await page.goto("/");
  await expect(page.locator(hero)).toHaveAttribute("data-relief", "live");
  await expect(page.locator("canvas")).toHaveCount(1);
  expect(await page.locator(hero).getAttribute("aria-hidden")).toBe("true");
  expect(await draws.pins()).toBe(totalTests);
  const before = await draws.of("abertura");
  await expect.poll(() => draws.of("abertura")).toBeGreaterThan(before);

  await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
  await expect(page.locator(hero)).toHaveAttribute("data-running", "false");
  await expect(page.locator("#contato [data-relief]")).toHaveAttribute("data-relief", "live");
  await expect(page.locator('[data-running="true"]')).toHaveCount(1);
  await page.waitForTimeout(200);
  const stopped = await draws.of("abertura");
  await page.waitForTimeout(600);
  expect(await draws.of("abertura")).toBe(stopped);

  await jump(page, 0);
  await expect.poll(() => draws.of("abertura")).toBeGreaterThan(stopped);
  await expect(page.locator("#contato [data-relief]")).toHaveAttribute("data-running", "false");

  await page.evaluate(() => document.querySelector<HTMLCanvasElement>(".hero canvas")?.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext());
  await expect(page.locator(hero)).toHaveAttribute("data-relief", "poster");
  await expect(page.locator(".hero canvas")).toHaveCount(0);
  await expect(page.locator(`${hero} img`)).toBeVisible();
  expect(errors).toEqual([]);
});

test("sem placa de vídeo, a cena por software é recusada e fica o pôster", async ({ page }) => {
  const errors = watchErrors(page);
  // O que o navegador faz numa máquina virtual: recusa quem pede desempenho e atende quem aceita qualquer coisa.
  await page.addInitScript(() => {
    type GetContext = (this: HTMLCanvasElement, type: string, options?: WebGLContextAttributes) => RenderingContext | null;
    const real = HTMLCanvasElement.prototype.getContext as GetContext;
    const software: GetContext = function (type, options) {
      if (type === "webgl2") (window as unknown as { asked: number }).asked = ((window as unknown as { asked?: number }).asked ?? 0) + 1;
      return options?.failIfMajorPerformanceCaveat ? null : real.call(this, type, options);
    };
    HTMLCanvasElement.prototype.getContext = software as typeof HTMLCanvasElement.prototype.getContext;
  });
  await page.goto("/");
  await page.waitForFunction(() => (window as unknown as { asked?: number }).asked);
  await expect(page.locator(hero)).toHaveAttribute("data-relief", "poster");
  await expect(page.locator(`${hero} img`)).toBeVisible();
  await expect(page.locator("canvas")).toHaveCount(0);
  // Uma recusa basta: o fechamento nem tenta de novo.
  await jump(page, await page.evaluate(() => document.documentElement.scrollHeight));
  await expect(page.locator('#contato [data-relief="poster"] img')).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { asked: number }).asked)).toBe(1);
  expect(errors).toEqual([]);
});

test("com a aba oculta, a cena para", async ({ page }) => {
  const draws = await countDraws(page);
  await page.goto("/");
  await expect(page.locator(hero)).toHaveAttribute("data-running", "true");
  await hideTab(page, true);
  await expect(page.locator(hero)).toHaveAttribute("data-running", "false");
  const stopped = await draws.of("abertura");
  await page.waitForTimeout(500);
  expect(await draws.of("abertura")).toBe(stopped);
  await hideTab(page, false);
  await expect.poll(() => draws.of("abertura")).toBeGreaterThan(stopped);
});

test("o campo sobe sob o mouse, e o pico acende em verde", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(hero)).toHaveAttribute("data-relief", "live");
  await page.mouse.move(2, 2);
  // Entre uma onda e outra o campo fica em repouso. Cada foto esconde a aba, e isso adia a próxima onda.
  const spot = { x: 430, y: 400, width: 300, height: 260 };
  await expect.poll(() => greenIn(page, spot), patience).toBeLessThan(150);
  await page.mouse.move(560, 600, { steps: 8 });
  await expect.poll(() => greenIn(page, spot), patience).toBeGreaterThan(600);
  await page.mouse.move(2, 2);
  await expect.poll(() => greenIn(page, spot), patience).toBeLessThan(150);
});

test("a onda atravessa o relevo sozinha, da esquerda para a direita", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(hero)).toHaveAttribute("data-relief", "live");
  await expect(page.locator(".hero")).toHaveAttribute("data-live", "sim");
  // Onde está o verde, em faixas de um quarto da largura, lido na própria cena a cada 120ms, até a onda chegar à ponta.
  const seen = await page.evaluate(async (limit) => {
    const canvas = document.querySelector<HTMLCanvasElement>(".hero canvas")!;
    const small = new OffscreenCanvas(120, 60).getContext("2d", { willReadFrequently: true })!;
    const peaks: number[] = [];
    const frame = () => new Promise((done) => requestAnimationFrame(done));
    for (const end = performance.now() + limit; performance.now() < end && peaks.at(-1) !== 3; ) {
      await frame();
      small.clearRect(0, 0, 120, 60);
      small.drawImage(canvas, 0, 0, 120, 60);
      const { data } = small.getImageData(0, 30, 120, 30);
      const bands = [0, 0, 0, 0];
      for (let i = 0; i < data.length; i += 4) if (data[i + 1]! > 50 && data[i + 1]! > data[i]! * 1.5) bands[Math.floor((((i / 4) % 120) / 120) * 4)]! += 1;
      const top = Math.max(...bands);
      if (top > 12 && peaks.at(-1) !== bands.indexOf(top)) peaks.push(bands.indexOf(top));
      await new Promise((done) => setTimeout(done, 100));
    }
    return peaks;
  }, process.env.CI ? patience.timeout : 12_000);
  expect(seen.at(-1), seen.join(" → ")).toBe(3);
  expect(seen.filter((band, index) => index > 0 && band < seen[index - 1]!), seen.join(" → ")).toEqual([]);
});

test("a moldura se dissolve: nenhuma borda reta aparece, no alto da página, no meio da rolagem e no fechamento", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(hero)).toHaveAttribute("data-relief", "live");
  const end = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  for (const [place, top] of [["hero", 0], ["hero", 420], ["contact", end - 200], ["contact", end]] as const) {
    await jump(page, top);
    await expect(page.locator(`.${place} [data-relief]`)).toHaveAttribute("data-relief", "live");
    await page.waitForTimeout(900);
    const relief = page.locator(`.${place} [data-relief]`);
    const frame = (await relief.boundingBox())!;
    const from = Math.max(frame.y, 100);
    const to = Math.min(frame.y + frame.height, 768);
    // Faixas de 3px coladas nas bordas da moldura que estão na tela: com ou sem o relevo, têm de ser a mesma coisa.
    const strips = [
      { x: 0, y: from, width: 3, height: to - from },
      { x: 1363, y: from, width: 3, height: to - from },
      ...(frame.y + frame.height <= 768 ? [{ x: 0, y: frame.y + frame.height - 3, width: 1366, height: 3 }] : []),
      ...(frame.y >= 100 ? [{ x: 0, y: frame.y, width: 1366, height: 3 }] : []),
    ];
    const show = (visibility: string) => relief.evaluate((item: HTMLElement, value) => void (item.style.visibility = value), visibility);
    const scene = await pixels(page, strips);
    await show("hidden");
    const empty = await pixels(page, strips);
    await show("");
    strips.forEach((clip, i) => expect(scene[i]!.brightest - empty[i]!.brightest, JSON.stringify({ place, top, clip })).toBeLessThanOrEqual(2));
  }
});

test("badge: inclina no máximo 6 graus com o mouse, e o elemento inteiro leva ao Credly", async ({ page }) => {
  await openReady(page, "/");
  const badge = page.getByRole("link", { name: "Verificar AWS Certified Cloud Practitioner no Credly" });
  await expect(badge).toHaveAttribute("href", /^https:\/\/www\.credly\.com\/badges\//);
  await settled(badge);
  await badge.hover({ position: { x: 4, y: 4 } });
  await expect(badge).toHaveAttribute("data-lit", "true");
  const angles = await badge.locator(".badge-plate").evaluate((plate) => plate.style.transform.match(/-?[\d.]+(?=deg)/g)!.map(Number));
  expect(Math.max(...angles.map(Math.abs))).toBeGreaterThan(3);
  expect(Math.max(...angles.map(Math.abs))).toBeLessThanOrEqual(6);
  await page.mouse.move(2, 2);
  await expect(badge).not.toHaveAttribute("data-lit", "true");
});

test.describe("celular", () => {
  test.use({ ...phone(390, 844), deviceScaleFactor: 3 });

  test("um quarto dos pinos, resolução contida e nenhum quadro em repouso", async ({ page }) => {
    const draws = await countDraws(page);
    await page.goto("/");
    await expect(page.locator(hero)).toHaveAttribute("data-relief", "live");
    expect(totalTests % PHONE_SHARE).toBe(0);
    expect(await draws.pins()).toBe(totalTests / PHONE_SHARE);
    expect(await page.locator(".hero canvas").evaluate((canvas: HTMLCanvasElement) => canvas.width / canvas.clientWidth)).toBeLessThanOrEqual(1.5);
    // A onda de entrada passa uma vez e a cena dorme até o próximo toque.
    const rested = async () => {
      const count = await draws.of("abertura");
      await page.waitForTimeout(400);
      return (await draws.of("abertura")) - count;
    };
    await expect.poll(rested, patience).toBe(0);
    const asleep = await draws.of("abertura");
    await page.touchscreen.tap(200, 420);
    await expect.poll(() => draws.of("abertura")).toBeGreaterThan(asleep + 5);
    await expect.poll(rested, patience).toBe(0);
  });

  test("fechamento: o cume espera apagado, acende com a cópia do e-mail e se apaga de novo", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await openReady(page, "/");
    await jump(page, await page.evaluate(() => document.documentElement.scrollHeight));
    await expect(page.locator("#contato [data-relief]")).toHaveAttribute("data-relief", "live");
    const last = (await page.locator("#contato").getByRole("button", { name: /WhatsApp/ }).boundingBox())!;
    const bottom = (await page.locator("#contato").boundingBox())!;
    const spot = { x: 0, y: last.y + last.height + 8, width: 390, height: bottom.y + bottom.height - last.y - last.height - 8 };
    const green = () => greenIn(page, spot);
    await expect.poll(green).toBe(0);
    await page.getByRole("button", { name: "Copiar" }).tap();
    // A luz parte quando a cópia termina, e cada foto esconde a aba. Sem esperar o aviso, a primeira foto chegaria antes dela.
    await expect(page.locator("#contato").getByText("Copiado")).toBeVisible();
    // Com placa de vídeo o pulso dura um instante: as primeiras fotos vêm em sequência, e não de segundo em segundo.
    await expect.poll(green, { timeout: patience.timeout }).toBeGreaterThan(1000);
    await expect.poll(green, patience).toBe(0);
  });
});
