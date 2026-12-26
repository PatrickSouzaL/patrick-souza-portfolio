// Gera as imagens paradas do fundo vivo a partir do próprio motor, sempre no mesmo instante: uma larga e uma em pé por
// cena, e uma por moldura que a página reserva para uma formação, com a posição dos rótulos. Com o site no ar, refaz
// também os cartões de compartilhamento, um por idioma.
//   node scripts/poster.mjs [endereço]
import { chromium } from "@playwright/test";
import { readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { createRequire, stripTypeScriptTypes } from "node:module";
import { PHONE_SHARE, totalTests } from "../content/suites.ts";

// O sharp já vem com o Next, que o usa para otimizar imagens.
const sharp = createRequire(createRequire(import.meta.url).resolve("next/package.json"))("sharp");

const site = process.argv[2];
const stage = `<!doctype html><style>body{margin:0;background:#060807}canvas{display:block;width:100vw;height:100vh}</style>
<script>globalThis.process={env:{NODE_ENV:"production"}}</script>
<script type="importmap">{"imports":{"@/":"/"}}</script><canvas></canvas>`;

// Um servidor mínimo entrega o motor sem os tipos: não é preciso build para fotografar a cena.
const server = createServer(async ({ url }, response) => {
  const source = /^\/(components|content|lib)\/[\w/-]+$/.test(url) ? await readFile(`.${url}.ts`, "utf8") : null;
  response.setHeader("Content-Type", source === null ? "text/html" : "text/javascript");
  response.end(source === null ? stage : stripTypeScriptTypes(source));
}).listen(0);
await new Promise((ready) => server.once("listening", ready));

const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--ignore-gpu-blocklist"] });

/**
 * O instante de cada cena. O texto da seção passa por cima da imagem: na tela larga ele ocupa a esquerda, e na tela em
 * pé, a largura toda. A máscara é a mesma que o fundo vivo usa. A stack não está aqui: ela é uma moldura só.
 */
const moments = {
  opening: { at: 0, signals: {}, seconds: 7.4 },
  projects: { at: 0.3, signals: { focus: 0 }, seconds: 6 },
  trampo: { at: 0.2, signals: { score: 0.94 }, seconds: 6 },
  lancaqi: { at: 0.35, signals: {}, seconds: 6 },
  disk: { at: 0.3, signals: { seek: 0.7 }, seconds: 6 },
  aws: { at: 0.4, signals: {}, seconds: 6 },
  about: { at: 0.4, signals: {}, seconds: 6 },
  contact: { at: 0.9, signals: {}, seconds: 7 },
};

/** Uma página só com o motor, do tamanho da foto. */
async function studio(width, height, pins) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto(`http://localhost:${server.address().port}`);
  await page.evaluate(
    async ({ pins, tall }) => {
      const { createField } = await import("/components/field/engine");
      // Sem o ritmo do celular: a foto sai na melhor qualidade, quadro a quadro.
      window.field = createField({ canvas: document.querySelector("canvas"), pins, tall, touch: false, onLost: () => {} });
      window.now = 1000;
      field.resize();
      window.run = async (state, seconds) => {
        for (let frame = 0; frame < seconds * 60; ) {
          now += 1000 / 60;
          if (field.frame(now, state) === "drawn") frame += 1;
          else await new Promise((next) => setTimeout(next, 8));
          if (frame % 20 === 19) await new Promise(requestAnimationFrame);
        }
      };
    },
    { pins, tall: height > width },
  );
  return page;
}

async function photograph(page, file, clip) {
  await sharp(await page.screenshot({ clip })).webp({ quality: 62, effort: 6 }).toFile(file);
  console.log(file);
}

async function stills(suffix, width, height, pins) {
  const page = await studio(width, height, pins);
  const route = Object.keys(moments);
  for (const [index, name] of route.entries()) {
    await page.evaluate(
      async ({ route, index, moment, width, height }) => {
        while (field.prepare(route)) await new Promise((next) => setTimeout(next, 8));
        // A última cena é o destino da passagem, como na página.
        const last = index === route.length - 1;
        const view = { at: moment.at, open: 0, read: 0 };
        const text = width > height ? { left: 0, top: 0, right: width * 0.5, bottom: height, strength: 0.88 } : { left: 0, top: 0, right: width, bottom: height, strength: 0.62 };
        const state = { from: route[last ? index - 1 : index], to: route[last ? index : index + 1], mix: last ? 1 : 0, views: [view, view], rush: 0, quiet: index === 0 ? [] : [text] };
        for (const [signal, value] of Object.entries(moment.signals)) field.signal(signal, value);
        await run(state, moment.seconds);
      },
      { route, index, moment: moments[name], width, height },
    );
    await photograph(page, `public/assets/cena-${name}${suffix}.webp`);
  }
}

/**
 * As molduras: a formação como se encaixa na página com a peça aberta. `span` é a parte da largura da tela que a moldura
 * ocupa, porque é ela que dá a perspectiva; `cut` é o recorte do meio que vira a foto; `lift` sobe a formação; e
 * `states` são os sinais de cada foto da mesma moldura.
 */
const frames = {
  aws: { screen: [1200, 900], cut: [1200, 860], span: 0.88, lift: 0.1, seconds: 7, states: { "": { zone: -1 }, "-a": { zone: 0 }, "-b": { zone: 1 } } },
  stack: { screen: [1200, 780], cut: [1200, 780], span: 0.92, lift: 0, seconds: 6, states: { "": { hot: 0 } } },
  lancaqi: { screen: [1600, 900], cut: [1600, 480], span: 0.7, lift: 0, seconds: 6, states: { "": {} } },
  disk: { screen: [1400, 880], cut: [700, 440], span: 0.45, lift: 0, seconds: 6, states: { "": { seek: 0.7 } } },
  // No celular a fileira para sempre com um marco no meio: a foto tem um nó ali, aceso, e os vizinhos a um passo dele.
  about: { screen: [1200, 800], cut: [1200, 120], span: 1, lift: 0, seconds: 6, states: { "": { trail: { front: 3.4, centre: 3, count: 7, amp: 4 } } } },
};

async function docked([name, { screen, cut: [width, height], span, lift, seconds, states }]) {
  const page = await studio(...screen, totalTests);
  const clip = { x: (screen[0] - width) / 2, y: (screen[1] - height) / 2, width, height };
  let spots = [];
  for (const [suffix, signals] of Object.entries(states)) {
    spots = await page.evaluate(
      async ({ name, signals, seconds, span, lift, first, clip }) => {
        while (field.prepare([name])) await new Promise((next) => setTimeout(next, 8));
        const view = { at: 0.5, open: 1, read: 0.5, anchor: { x: 0, y: lift, size: 1, width: span } };
        const state = { from: name, to: name, mix: 0, views: [view, view], rush: 0, quiet: [] };
        if (first) await run(state, 2);
        for (const [signal, value] of Object.entries(signals)) field.signal(signal, value);
        await run(state, seconds);
        const points = name === "aws" ? (await import("/components/aws/points")).cloudPoints : name === "stack" ? (await import("/components/field/formations")).HUBS : [];
        const places = field.project(name, points);
        const share = (value, size) => Math.round((value / size) * 1000) / 10;
        return points.map((_, index) => [share(places[index * 3] - clip.x, clip.width), share(places[index * 3 + 1] - clip.y, clip.height)]);
      },
      { name, signals, seconds, span, lift, first: suffix === "", clip },
    );
    await photograph(page, `public/assets/quadro-${name}${suffix}.webp`, clip);
  }
  await page.close();
  return [name, { width, height, spots }];
}

/** O cartão é a abertura do site, sem menu nem botões, e com letra própria: ele é visto pequeno, no meio de uma conversa. */
async function card(path, file) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, bypassCSP: true });
  await page.goto(new URL(path, site).href);
  await page.addStyleTag({
    content: `
      .site-header, .status-bar, .backbone, .hero-card, .hero-actions, .hero-meter { display: none !important }
      .hero .shell { padding-top: 5.5rem !important }
      .hero-copy { grid-column: 1 / -1 !important }
      .hero-name { font-size: 5.25rem !important }
      .hero-role { font-size: 2.875rem !important }
      .hero-lead { font-size: 1.125rem !important }`,
  });
  await page.locator("html[data-field=live]").waitFor();
  // No cartão o texto está no céu, longe do relevo: sem a máscara de leitura, o cume aparece inteiro.
  await page.evaluate(() => {
    for (const text of document.querySelectorAll(".hero [data-quiet]")) text.removeAttribute("data-quiet");
    dispatchEvent(new Event("resize"));
  });
  await page.waitForTimeout(3200);
  // A mão passa pelo relevo durante a foto, e os pinos em volta dela acendem, como para quem visita.
  let shot;
  for (let step = 0; step < 60; step += 1) {
    await page.mouse.move(820 + Math.sin(step / 4) * 110, 455 + Math.cos(step / 4) * 30);
    if (step === 40) shot = page.screenshot();
  }
  await sharp(await shot).png({ palette: true, quality: 90 }).toFile(file);
  console.log(file);
}

await Promise.all([stills("", 1600, 900, totalTests), stills("-retrato", 720, 1440, totalTests / PHONE_SHARE)]);
const lines = [];
for (const frame of Object.entries(frames)) {
  const [name, data] = await docked(frame);
  lines.push(`  ${JSON.stringify(name)}: ${JSON.stringify(data)}`);
}
await writeFile("components/system/frames.json", `{\n${lines.join(",\n")}\n}\n`);
if (site) for (const [path, file] of [["/", "public/assets/cartao.png"], ["/en", "public/assets/cartao-en.png"]]) await card(path, file);
await browser.close();
server.close();
