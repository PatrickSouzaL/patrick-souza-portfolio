import { expect, type Locator, type Page } from "@playwright/test";
import { awsFailover } from "../../content/certifications.ts";
import { type DemoJob, report } from "../../content/trampo-demo.ts";
import { rateJob, startingSettings } from "../../lib/scoring.ts";

export const pages = ["/", "/cases/trampo-app", "/cases/lancaqi", "/cases/analise-de-disco", "/lab"];
/** O endereço da mesma página em inglês. */
export const inEnglish = (path: string) => (path === "/" ? "/en" : `/en${path}`);
export const allPages = [...pages, ...pages.map(inEnglish)];

/** Contexto de celular: toque, sem ponteiro de mouse e com a janela que o aparelho realmente tem. */
export const phone = (width: number, height: number) => ({ viewport: { width, height }, isMobile: true, hasTouch: true });

/** Junta erro de console, exceção e violação de CSP. A lista tem de terminar vazia. */
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

/** Compara com a largura pedida: no celular o `innerWidth` cresce junto com o que vaza e esconderia o defeito. */
export async function expectNoSidewaysScroll(page: Page) {
  const { width } = page.viewportSize()!;
  expect(await page.evaluate(() => Math.max(document.documentElement.scrollWidth, Math.round(innerWidth)))).toBeLessThanOrEqual(width);
}

/**
 * Para os testes que são da cena 3D. Sem placa de vídeo, como no CI, o site fica com o pôster: aqui o teste aceita a cena
 * desenhada pelo processador, sem suavizar as bordas, que é o mais caro. Com placa, nada muda.
 */
export const withScene = (page: Page) =>
  page.addInitScript(() => {
    type GetContext = (this: HTMLCanvasElement, type: string, options?: object) => RenderingContext | null;
    const real = HTMLCanvasElement.prototype.getContext as GetContext;
    const patient: GetContext = function (type, options) {
      return real.call(this, type, options) ?? real.call(this, type, { ...options, failIfMajorPerformanceCaveat: false, antialias: false });
    };
    HTMLCanvasElement.prototype.getContext = patient as typeof HTMLCanvasElement.prototype.getContext;
  });

/** Abre a página e espera o script assumir. Antes disso, um clique ainda não tem quem o atenda. */
export async function openReady(page: Page, path: string) {
  await page.goto(path);
  await expect(page.locator('[data-reveal="espera"]').first()).toBeAttached();
}

/**
 * Traz o alvo para a tela e espera ele poder ser usado: a entrada do bloco terminou e o React já atende o nó. O teste
 * salta direto para a seção, então chega antes do código dela, o que quem rola não consegue fazer.
 */
export async function settled(target: Locator) {
  await target.scrollIntoViewIfNeeded();
  await expect
    .poll(() =>
      target.evaluate((item) => {
        const block = item.closest<HTMLElement>("[data-reveal]");
        const entered = !block || (block.dataset.reveal !== "espera" && block.getAnimations().length === 0);
        return entered && Object.keys(item).some((key) => key.startsWith("__reactProps"));
      }),
      // Com a máquina ocupada por outros testes o código demora mais. A pressa dele não é assunto de quem espera aqui.
      { timeout: process.env.CI ? 60_000 : 15_000 },
    )
    .toBe(true);
}

/** A claridade média de um pedaço da tela, de 0 a 255, e quanto ele puxa para o verde. */
export async function tones(page: Page, clip: { x: number; y: number; width: number; height: number }) {
  const png = (await page.screenshot({ clip })).toString("base64");
  return page.evaluate(async (data) => {
    const image = await createImageBitmap(new Blob([Uint8Array.from(atob(data), (char) => char.charCodeAt(0))], { type: "image/png" }));
    const paint = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
    paint.drawImage(image, 0, 0);
    const { data: pixels } = paint.getImageData(0, 0, image.width, image.height);
    let light = 0;
    let green = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      light += (pixels[i]! + pixels[i + 1]! + pixels[i + 2]!) / 3;
      green += Math.max(pixels[i + 1]! - pixels[i]!, 0);
    }
    const count = pixels.length / 4;
    return { light: light / count, green: green / count };
  }, png);
}

export const brightness = async (...where: Parameters<typeof tones>) => (await tones(...where)).light;

/** Finge que a aba saiu da frente ou voltou. */
export const hideTab = (page: Page, hidden: boolean) =>
  page.evaluate((value) => {
    Object.defineProperty(document, "hidden", { value, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  }, hidden);

/** Põe o alvo no meio da tela. Duas vezes: o código da seção pode chegar no caminho e mudar uma altura. */
export async function center(page: Page, selector: string) {
  for (let turn = 0; turn < 2; turn += 1) {
    await page.locator(selector).first().evaluate((item) => {
      const box = item.getBoundingClientRect();
      scrollTo({ top: box.top + scrollY - Math.max((innerHeight - box.height) / 2, 90), behavior: "instant" });
    });
    await page.waitForTimeout(150);
  }
}

/** Os botões que derrubam e restauram as zonas da nuvem. No celular, o do sensor mora no mesmo bloco. */
export const zoneButtons = (page: Page) => page.locator(".cloud-stage").getByRole("button", { name: new RegExp(`^(${awsFailover.drop.split("{")[0]}|${awsFailover.restore})`) });

/** Abre todos os acordeões, como quem lê tudo. */
export const unfold = (page: Page) => page.locator("details").evaluateAll((items) => items.forEach((item) => ((item as HTMLDetailsElement).open = true)));

export const jump = (page: Page, top: number) => page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), top);

/** Um dedo de verdade: desce na tela, puxa a página para cima e sobe. Quem rola é o navegador. */
export async function swipe(page: Page, x: number, y: number, by: number) {
  const finger = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", at?: number) => finger.send("Input.dispatchTouchEvent", { type, touchPoints: at === undefined ? [] : [{ x, y: at }] });
  await touch("touchStart", y);
  const steps = Math.ceil(Math.abs(by) / 14);
  for (let step = 1; step <= steps; step += 1) {
    await touch("touchMove", y - (by * step) / steps);
    await page.waitForTimeout(12);
  }
  await touch("touchEnd");
}

/**
 * Percorre a página como quem lê, para acontecer tudo o que depende da rolagem. Cada parada espera a tela ser
 * desenhada: com a máquina ocupada, um tempo fixo passaria por cima de seções inteiras entre dois quadros.
 */
export async function walk(page: Page) {
  await page.evaluate(async () => {
    const frame = () => new Promise((done) => requestAnimationFrame(done));
    for (let y = 0; y <= document.documentElement.scrollHeight; y += 500) {
      scrollTo({ top: y, behavior: "instant" });
      await frame();
      await frame();
      await new Promise((done) => setTimeout(done, 30));
    }
  });
}

/** Espera a tela ser desenhada tantas vezes. Com a máquina ocupada, tempo no relógio não quer dizer quadro na tela. */
export const frames = (page: Page, count: number) =>
  page.evaluate(
    (total) =>
      new Promise<void>((done) => {
        let left = total;
        const tick = () => ((left -= 1) > 0 ? requestAnimationFrame(tick) : done());
        requestAnimationFrame(tick);
      }),
    count,
  );

/** O veredito que a extensão escreve para uma vaga, com os critérios de partida. */
export const verdictOf = (job: Pick<DemoJob, "facts">) => report.labels[rateJob(job.facts, startingSettings).band];
