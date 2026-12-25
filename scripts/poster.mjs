// Gera as imagens do relevo a partir do próprio motor, sempre no mesmo quadro: o pôster largo, o de celular e o
// cartão de compartilhamento, um por idioma.
//   node scripts/poster.mjs [endereço]     com o site no ar, refaz também os cartões
import { chromium } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { createRequire, stripTypeScriptTypes } from "node:module";

// O sharp já vem com o Next, que o usa para otimizar imagens.
const sharp = createRequire(createRequire(import.meta.url).resolve("next/package.json"))("sharp");

const site = process.argv[2];
const stage = `<!doctype html><style>body{margin:0}#host{position:relative;height:100vh}canvas{position:absolute;width:100%;height:100%}</style>
<script type="importmap">{"imports":{"@/":"/"}}</script><div id="host"></div>`;

// Um servidor mínimo entrega o motor sem os tipos: não é preciso build para fotografar a cena.
const server = createServer(async ({ url }, response) => {
  const source = /^\/(components|content|lib)\/[\w/-]+$/.test(url) ? await readFile(`.${url}.ts`, "utf8") : null;
  response.setHeader("Content-Type", source === null ? "text/html" : "text/javascript");
  response.end(source === null ? stage : stripTypeScriptTypes(source));
}).listen(0);
await new Promise((ready) => server.once("listening", ready));

const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--ignore-gpu-blocklist"] });

async function poster(file, scene, width, height) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto(`http://localhost:${server.address().port}`);
  await page.evaluate(async (name) => {
    const { createRelief, scenes } = await import("/components/relief/engine");
    await new Promise((onReady, onLost) =>
      createRelief({ ...scenes[name], touch: name === "phone", onLost }).place({ host: document.querySelector("#host"), arc: "sai", lit: true, onReady }),
    );
  }, scene);
  await sharp(await page.screenshot()).webp({ quality: 64, effort: 6 }).toFile(file);
  console.log(file);
}

/** O cartão é a abertura do site com o pôster no lugar da cena, sem menu nem botões. */
async function card(path, file) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, bypassCSP: true, reducedMotion: "reduce" });
  await page.goto(new URL(path, site).href);
  await page.addStyleTag({
    content: `
      .site-header, .hero-veil, .hero aside, .hero h1 + div { display: none !important }
      .hero .shell { padding-top: 6.5rem !important }
      .hero .shell > div { grid-column: 1 / -1 !important }
      .hero-name { font-size: 5.25rem !important }
      .hero-role { font-size: 2.875rem !important }
      .relief { inset: 6rem 0 -4rem !important }`,
  });
  await page.waitForLoadState("networkidle");
  await sharp(await page.screenshot()).png({ palette: true, quality: 90 }).toFile(file);
  console.log(file);
}

await Promise.all([
  poster("public/assets/relevo.webp", "wide", 2640, 1200),
  poster("public/assets/relevo-retrato.webp", "phone", 840, 1260),
]);
if (site) await Promise.all([card("/", "public/assets/cartao.png"), card("/en", "public/assets/cartao-en.png")]);
await browser.close();
server.close();
