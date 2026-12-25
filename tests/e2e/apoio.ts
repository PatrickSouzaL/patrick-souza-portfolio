import { expect, type Locator, type Page } from "@playwright/test";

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
    )
    .toBe(true);
}

export const jump = (page: Page, top: number) => page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), top);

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
