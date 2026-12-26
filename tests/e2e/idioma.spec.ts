import { expect, type Page, test } from "@playwright/test";
import { en } from "../../content/en/index.ts";
import { pt } from "../../content/index.ts";
import { inEnglish, openReady, pages, phone } from "./apoio.ts";

/** Seletor de idioma: o outro idioma é um link com o nome dele. */
const toggle = (page: Page, name: "English" | "Português") => page.locator(".site-header").getByRole("link", { name: new RegExp(name) });

/** Para a leitura no meio de uma seção, longe do começo dela. */
const readInside = (page: Page, selector: string) =>
  page.locator(selector).evaluate((section) => {
    const { top, height } = section.getBoundingClientRect();
    scrollTo({ top: top + scrollY + height / 2, behavior: "instant" });
  });

test("cada página existe nos dois idiomas, com endereço oficial, versão irmã e cartão próprios", async ({ request, baseURL }) => {
  const tag = (html: string, pattern: string) => html.match(new RegExp(pattern))?.[1] ?? "";
  for (const path of pages) {
    const seen: string[][] = [];
    for (const [address, lang, locale] of [[path, "pt-BR", "pt_BR"], [inEnglish(path), "en", "en_US"]] as const) {
      const html = await (await request.get(address)).text();
      expect(tag(html, '<html lang="([^"]+)"'), address).toBe(lang);
      // O endereço do site só é conhecido na publicação: aqui interessa o caminho.
      const route = (value: string) => new URL(value).pathname;
      expect(route(tag(html, '<link rel="canonical" href="([^"]+)"')), address).toBe(address);
      for (const [version, target] of [["pt-BR", path], ["en", inEnglish(path)], ["x-default", path]] as const) {
        expect(route(tag(html, `<link rel="alternate" hrefLang="${version}" href="([^"]+)"`)), `${address} ${version}`).toBe(target);
      }
      expect(tag(html, '<meta property="og:locale" content="([^"]+)"'), address).toBe(locale);
      const image = route(tag(html, '<meta property="og:image" content="([^"]+)"'));
      expect((await request.get(new URL(image, baseURL).href)).headers()["content-type"], address).toBe("image/png");
      const facts = [
        tag(html, "<title>([^<]+)</title>"),
        tag(html, '<meta name="description" content="([^"]+)"'),
        tag(html, '<meta property="og:title" content="([^"]+)"'),
        tag(html, '<meta property="og:description" content="([^"]+)"'),
        image,
      ];
      expect(facts.every(Boolean), address).toBe(true);
      seen.push(facts);
    }
    // O nome dos projetos é o mesmo; a descrição e o cartão, nunca.
    for (const index of [1, 3, 4]) expect(seen[0]![index], path).not.toBe(seen[1]![index]);
  }
});

test("em inglês não sobra texto de interface em português, nem para o leitor de tela", async ({ page }) => {
  const names = /Análise de disco e hardware|LançaQi|Sólides|Centro Universitário Newton Paiva|Hype Tecnologia|Português|\S+\.com\b/g;
  const leftover = /[ãõçáéíóúâêôà]|\b(de|da|das|dos|para|com|uma|você|seus?|suas?|pelo|pela|ou|vagas?|nota)\b/i;
  for (const path of pages.map(inEnglish)) {
    await openReady(page, path);
    await expect(page.locator(".status-bar")).toHaveAttribute("data-ready", "true");
    const texts = await page.evaluate(() => {
      const found: string[] = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      // O título que está entrando é repartido em palavras, e o texto inteiro dele fica no `aria-label`, lido logo abaixo.
      while (walker.nextNode()) if (!walker.currentNode.parentElement!.closest("script, style, .title-line")) found.push(walker.currentNode.textContent!);
      for (const item of document.querySelectorAll("[aria-label], [alt], [title]")) {
        for (const name of ["aria-label", "alt", "title"]) found.push(item.getAttribute(name) ?? "");
      }
      return found;
    });
    expect(texts.filter((text) => leftover.test(text.replace(names, ""))), path).toEqual([]);
  }
});

for (const [name, options] of [["computador", { viewport: { width: 1366, height: 768 } }], ["celular", phone(390, 844)]] as const) {
  test.describe(name, () => {
    test.use(options);

    test("o seletor fica à vista no cabeçalho, e trocar de idioma mantém a seção", async ({ page }) => {
      await openReady(page, "/");
      for (const [section, heading] of [["trampo-app", "Trampo.app"], ["aws", en.ui.aws.title], ["sobre", en.ui.about.title]] as const) {
        await readInside(page, `#${section}`);
        await expect(toggle(page, "English")).toBeInViewport({ ratio: 1 });
        const { width, height } = (await toggle(page, "English").boundingBox())!;
        expect(Math.min(width, height)).toBeGreaterThanOrEqual(43.5);

        await toggle(page, "English").click();
        await expect(page).toHaveURL(new RegExp(`/en#${section}$`));
        await expect(page.locator("html")).toHaveAttribute("lang", "en");
        await expect(page.locator(`#${section}`).getByRole("heading", { level: 2, name: heading })).toBeInViewport();

        await expect(page.locator('[data-reveal="espera"]').first()).toBeAttached();
        await toggle(page, "Português").click();
        await expect(page).toHaveURL(new RegExp(`/#${section}$`));
        await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
        await expect(page.locator(`#${section}`).getByRole("heading", { level: 2 }).first()).toBeInViewport();
        await expect(page.locator('[data-reveal="espera"]').first()).toBeAttached();
      }
    });

    test("na abertura a troca volta ao topo, e por dentro de um projeto leva ao mesmo ponto", async ({ page }) => {
      await openReady(page, "/");
      await toggle(page, "English").click();
      await expect(page).toHaveURL(/\/en$/);
      expect(await page.evaluate(() => scrollY)).toBe(0);

      await openReady(page, "/en/cases/lancaqi");
      await readInside(page, 'section[aria-labelledby="decisoes"]');
      await toggle(page, "Português").click();
      await expect(page).toHaveURL(/\/cases\/lancaqi#decisoes$/);
      await expect(page.getByRole("heading", { name: pt.ui.case.decisions })).toBeInViewport();
    });
  });
}

test("pelo teclado também: passar pelo cabeçalho não tira a página do lugar", async ({ page }) => {
  await openReady(page, "/#aws");
  const reading = await page.evaluate(() => scrollY);
  expect(reading).toBeGreaterThan(1000);
  await page.locator(".site-header a").first().focus();
  for (let i = 0; i < 12 && !(await toggle(page, "English").evaluate((link) => link === document.activeElement)); i += 1) await page.keyboard.press("Tab");
  await expect(toggle(page, "English")).toBeFocused();
  expect(Math.abs((await page.evaluate(() => scrollY)) - reading)).toBeLessThan(40);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/en#aws$/);
});

test("a escolha fica guardada, e só ela redireciona", async ({ page }) => {
  await openReady(page, "/");
  await toggle(page, "English").click();
  await expect(page).toHaveURL(/\/en$/);

  // Voltar mostra a página de onde a pessoa veio, sem empurrá-la de novo para o inglês.
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");

  // Em uma visita nova, o endereço em português leva à versão escolhida, com a busca e a âncora.
  await page.goto("about:blank");
  await page.goto("/lab?origem=cartao#gravacao-atomica");
  await expect(page).toHaveURL(/\/en\/lab\?origem=cartao#gravacao-atomica$/);

  // Abrir o português em outra aba, a partir do site, é uma escolha: não volta para o inglês.
  const popup = page.waitForEvent("popup");
  await page.evaluate(() => void window.open("/lab"));
  const other = await popup;
  await other.waitForLoadState();
  await expect(other).toHaveURL(/\/lab$/);
  await expect(other.locator("html")).toHaveAttribute("lang", "pt-BR");
  await other.close();

  await toggle(page, "Português").click();
  await expect(page).toHaveURL(/\/lab#gravacao-atomica$/);
  await page.goto("about:blank");
  await page.goto("/");
  await expect(page).toHaveURL(/\/$/);
});

test.describe("navegador em inglês, primeira visita", () => {
  test.use({ locale: "en-US" });

  test("a porta de entrada continua em português", async ({ page }) => {
    await openReady(page, "/");
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
  });

  test("passar pela versão em inglês, sem usar o seletor, não muda a porta de entrada", async ({ page }) => {
    // Também não vale o que ficou guardado com o nome antigo, de quando qualquer clique de teste contava.
    await page.addInitScript(() => localStorage.setItem("idioma", "en"));
    await openReady(page, "/en");
    await page.goto("about:blank");
    await openReady(page, "/");
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
  });
});

test("terminal em inglês: explica, lista e navega sem sair do idioma", async ({ page }) => {
  await openReady(page, "/en");
  await page.keyboard.press("Control+k");
  await expect(page.getByRole("textbox", { name: "Command" })).toBeFocused();
  await page.keyboard.type("help");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("log")).toContainText(en.ui.terminal.hints.contact);
  await page.keyboard.type("nada");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("log")).toContainText("Command not found: nada");
  await page.keyboard.type("lab");
  await page.keyboard.press("Enter");
  await page.getByRole("log").getByRole("link", { name: en.lab.snippets[0]!.title }).click();
  await expect(page).toHaveURL(/\/en\/lab#saude-da-maquina$/);
});

test("endereço inexistente responde nos dois idiomas, e o seletor leva à página inicial", async ({ page }) => {
  expect((await page.goto("/en/nao-existe"))?.status()).toBe(404);
  await expect(page.getByRole("link", { name: pt.ui.notFound.back })).toBeVisible();
  await expect(page.getByRole("link", { name: en.ui.notFound.back })).toBeVisible();
  await toggle(page, "English").click();
  await expect(page).toHaveURL(/\/en$/);
  await page.goto("/cases/nao-existe");
  await page.getByRole("link", { name: en.ui.notFound.back }).click();
  await expect(page).toHaveURL(/\/en$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});
