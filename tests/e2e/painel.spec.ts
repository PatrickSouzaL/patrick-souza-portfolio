import { expect, type Locator, type Page, test } from "@playwright/test";
import { cases } from "../../content/cases.ts";
import { folders } from "../../content/disk-report.ts";
import { ui } from "../../content/ui.ts";
import { center, openReady, settled } from "./apoio.ts";

/*
 * O painel ao lado de uma lista, no computador: apontar mostra, o mouse chega até ele e lê, clicar fixa, e um clique fora
 * ou o Esc solta. Nenhum caminho do mouse pode deixar o painel vazio.
 */

type Point = readonly [number, number];

const inside = async (target: Locator, across = 0.5, down = 0.5): Promise<Point> => {
  const { x, y, width, height } = (await target.boundingBox())!;
  return [x + width * across, y + height * down];
};

/** A mão vai de um ponto ao outro em meio segundo, acelera e freia. No CI cada passo espera um quadro lento, e são menos. */
async function glide(page: Page, [x, y]: Point, [toX, toY]: Point) {
  const steps = process.env.CI ? 16 : 40;
  for (let step = 1; step <= steps; step += 1) {
    const share = (step / steps) ** 2 * (3 - (2 * step) / steps);
    await page.mouse.move(x + (toX - x) * share, y + (toY - y) * share);
    await page.waitForTimeout(8);
  }
}

/** A opacidade de cada prova do índice, na ordem da lista. */
const shown = (page: Page) => page.locator(".proof").evaluateAll((items) => items.map((item) => Number(getComputedStyle(item).opacity)));

/** Tudo o que o painel mostrou enquanto `run` acontecia, quadro a quadro. Quem olha é a página: a mão não para por isso. */
async function everyFrame(page: Page, run: () => Promise<void>) {
  const film = await page.evaluateHandle(() => {
    const seen = new Set<string>();
    let frame = 0;
    const look = () => {
      seen.add([...document.querySelectorAll(".proof")].map((item) => getComputedStyle(item).opacity).join(" "));
      frame = requestAnimationFrame(look);
    };
    look();
    return {
      end() {
        cancelAnimationFrame(frame);
        return [...seen];
      },
    };
  });
  await run();
  return film.evaluate((it) => it.end());
}

for (const [width, height] of [[1440, 900], [1280, 620]] as const) {
  test.describe(`projetos ${width}x${height}`, () => {
    test.use({ viewport: { width, height } });

    test("da linha até a prévia, na diagonal, ela não troca nem some, e espera quem está lendo", async ({ page }) => {
      await openReady(page, "/");
      const index = page.locator(".project-index");
      await center(page, ".project-index .rail");
      await settled(page.locator(".stage"));
      const row = await inside(page.locator(".rail > li").nth(2), 0.55);
      await page.mouse.move(...row);
      await expect(index).toHaveAttribute("data-turn", "2");
      await expect.poll(() => shown(page)).toEqual([0, 0, 1]);
      const stage = page.locator(".stage");
      const goal = await inside(stage, 0.4, 0.3);
      expect(await everyFrame(page, () => glide(page, row, goal))).toEqual(["0 0 1"]);
      // Mais do que o tempo de uma vez no revezamento, e em qualquer canto do painel.
      for (const [across, down] of [[0.5, 0.5], [0.95, 0.9], [0.06, 0.94], [0.9, 0.08]] as const) {
        await page.mouse.move(...(await inside(stage, across, down)));
        await page.waitForTimeout(1150);
        expect(await shown(page), `em ${across}, ${down}`).toEqual([0, 0, 1]);
      }
      await expect(index).toHaveAttribute("data-turn", "2");
    });
  });
}

test("projetos: clicar fixa a prévia, o texto dela se seleciona, e um clique fora ou o Esc solta", async ({ page }) => {
  await openReady(page, "/");
  const index = page.locator(".project-index");
  await center(page, ".project-index .rail");
  await settled(page.locator(".stage"));
  const rows = page.locator(".rail > li");
  const preview = page.locator(".preview");
  await expect(preview).toContainText(ui.projects.hint);

  await rows.nth(1).click();
  await expect(index).toHaveAttribute("data-pinned", "true");
  await expect(preview).toContainText(ui.projects.pinned);
  await expect(rows.nth(1).getByRole("button")).toHaveAttribute("aria-expanded", "true");
  // Fixada, apontar outra linha não troca nada. Clicar nela, sim: é ela que passa a valer.
  await rows.nth(0).hover();
  await page.waitForTimeout(400);
  await expect.poll(() => shown(page)).toEqual([0, 1, 0]);
  await rows.nth(0).click();
  await expect(index).toHaveAttribute("data-pinned", "true");
  await expect.poll(() => shown(page)).toEqual([1, 0, 0]);

  const words = page.locator(".proof").first().locator("p, h3, li, span").filter({ hasText: /\S{3}/ }).first();
  await words.click({ clickCount: 3 });
  expect(await page.evaluate(() => String(getSelection()).trim().length)).toBeGreaterThan(2);
  await expect(index).toHaveAttribute("data-pinned", "true");

  await page.mouse.click(8, 400);
  await expect(index).toHaveAttribute("data-pinned", "false");
  await expect(preview).toContainText(ui.projects.hint);

  // Um clique no próprio painel também fixa.
  await page.locator(".stage").click({ position: { x: 40, y: 40 } });
  await expect(index).toHaveAttribute("data-pinned", "true");
  await page.keyboard.press("Escape");
  await expect(index).toHaveAttribute("data-pinned", "false");
});

test("projetos: pelo teclado, o foco mostra, Enter fixa, Esc solta, e a seta leva à seção", async ({ page }) => {
  await openReady(page, "/");
  const index = page.locator(".project-index");
  await center(page, ".project-index .rail");
  await settled(page.locator(".stage"));
  const pins = page.locator(".row-pin");
  await pins.nth(0).focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(pins.nth(1)).toBeFocused();
  await expect.poll(() => shown(page)).toEqual([0, 1, 0]);
  await expect(index).toHaveAttribute("data-pinned", "false");
  await page.keyboard.press("Enter");
  await expect(index).toHaveAttribute("data-pinned", "true");
  await expect(page.getByRole("region", { name: ui.projects.preview })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(index).toHaveAttribute("data-pinned", "false");
  await expect(pins.nth(1)).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 2, name: cases[1]!.name })).toBeInViewport({ timeout: 15_000 });
});

test("disco: a pasta apontada fica no painel até ser lida, o clique a fixa, e um clique fora ou o Esc solta", async ({ page }) => {
  await openReady(page, "/");
  const stage = page.locator(".disk-stage");
  await settled(stage.getByRole("button", { name: ui.report.run }));
  await center(page, ".disk-stage");
  await expect(stage).toHaveAttribute("data-scanning", "false", { timeout: 15_000 });
  const slabs = stage.locator(".slab");
  const detail = stage.locator(".folder-detail");
  const opened = stage.locator('.slab[data-on="true"]');

  const first = await inside(slabs.nth(0));
  await page.mouse.move(...first);
  await expect(detail).toContainText(folders[0]!.name);
  const goal = await inside(detail, 0.5, 0.3);
  await glide(page, first, goal);
  await page.waitForTimeout(900);
  await expect(detail, "passou por outros blocos no caminho").toContainText(folders[0]!.name);
  await expect(detail).toHaveCSS("opacity", "1");

  await slabs.nth(1).click();
  await expect(opened).toHaveCount(1);
  await expect(detail).toContainText(folders[1]!.name);
  await glide(page, await inside(slabs.nth(1)), goal);
  await expect(opened).toHaveCount(1);
  await expect(detail).toContainText(folders[1]!.name);
  // O vazio à direita da fileira de pastas também é fora.
  const [right] = await inside(stage, 0.99);
  const [, level] = await inside(stage.locator(".disk-list"));
  await page.mouse.click(right, level);
  await expect(opened).toHaveCount(0);

  const chips = stage.locator(".disk-list button");
  await chips.nth(1).focus();
  await page.keyboard.press("Tab");
  await expect(chips.nth(2)).toBeFocused();
  await expect(detail).toContainText(folders[1]!.name);
  await page.keyboard.press("Enter");
  await expect(opened).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(opened).toHaveCount(0);
});
