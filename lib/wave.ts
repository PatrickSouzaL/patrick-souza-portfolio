import { onFrame } from "./frame";
import { isStill } from "./motion";
import { FINE } from "./use-media";

/*
 * A onda em cima de HTML vivo, onde não dá para usar uma textura: um filtro SVG empurra os pixels do bloco para fora de
 * um anel que cresce, e cada cor anda uma distância um pouco diferente. Dura menos de um segundo e não deixa rastro: o
 * filtro só existe enquanto a onda passa, e o texto por baixo continua texto. No celular ela não passa: refazer o bloco
 * inteiro a cada quadro é mais do que a placa dele dá conta sem travar a rolagem.
 */

/** Lado do mapa do anel, em pixels, e a faixa do raio que ele ocupa. */
const MAP = 192;
const BAND = { from: 0.52, to: 0.98 };
/** Quanto uma cor se afasta da outra na crista, em fração do empurrão. */
const SPLIT = 0.22;
const SVG = "http://www.w3.org/2000/svg";

/** Vermelho e verde guardam para onde cada ponto é empurrado, na horizontal e na vertical. Meio-tom é parado. */
function ring() {
  const paper = Object.assign(document.createElement("canvas"), { width: MAP, height: MAP });
  const pen = paper.getContext("2d", { willReadFrequently: true })!;
  const map = pen.createImageData(MAP, MAP);
  for (let i = 0; i < MAP * MAP; i += 1) {
    const [x, y] = [(((i % MAP) + 0.5) / MAP) * 2 - 1, ((Math.floor(i / MAP) + 0.5) / MAP) * 2 - 1];
    const far = Math.hypot(x, y);
    const at = (far - BAND.from) / (BAND.to - BAND.from);
    const push = at > 0 && at < 1 ? Math.sin(at * Math.PI) ** 2 * Math.sin(at * Math.PI * 2) : 0;
    map.data.set([128 + (x / far) * push * 127, 128 + (y / far) * push * 127, 128, 255], i * 4);
  }
  pen.putImageData(map, 0, 0);
  return paper.toDataURL();
}

type Attributes = Record<string, string | number>;

function piece(name: string, attributes: Attributes, ...children: SVGElement[]) {
  const node = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
  node.append(...children);
  return node;
}

/** Deixa passar uma cor só. */
const only = (channel: number) => [0, 1, 2].map((row) => [0, 1, 2, 3, 4].map((column) => Number(row === channel && column === channel)).join(" ")).join(" ") + " 0 0 0 1 0";

function build(id: string) {
  const colors = ["r", "g", "b"];
  const map = piece("feImage", { href: ring(), preserveAspectRatio: "none", result: "anel" });
  const pushes = colors.map((color) => piece("feDisplacementMap", { in: "SourceGraphic", in2: "mapa", scale: 0, xChannelSelector: "R", yChannelSelector: "G", result: color }));
  const filter = piece(
    "filter",
    { id, x: 0, y: 0, width: 1, height: 1, primitiveUnits: "userSpaceOnUse", "color-interpolation-filters": "sRGB" },
    piece("feFlood", { "flood-color": "rgb(128,128,128)", result: "parado" }),
    map,
    piece("feMerge", { result: "mapa" }, piece("feMergeNode", { in: "parado" }), piece("feMergeNode", { in: "anel" })),
    ...pushes,
    ...colors.map((color, channel) => piece("feColorMatrix", { in: color, values: only(channel), result: `so-${color}` })),
    piece("feBlend", { in: "so-r", in2: "so-g", mode: "screen", result: "rg" }),
    piece("feBlend", { in: "rg", in2: "so-b", mode: "screen" }),
  );
  document.body.append(piece("svg", { "aria-hidden": "true", class: "wave-source" }, filter));
  return {
    /** O anel no lugar, com o raio dele, e o empurrão da crista, tudo em pixels. */
    set(x: number, y: number, radius: number, force: number) {
      for (const [name, value] of Object.entries({ x: x - radius, y: y - radius, width: radius * 2, height: radius * 2 })) map.setAttribute(name, value.toFixed(1));
      pushes.forEach((item, channel) => item.setAttribute("scale", (force * (1 + (channel - 1) * SPLIT)).toFixed(2)));
    },
  };
}

const ID = "onda";
let filter: ReturnType<typeof build> | undefined;
let running: { node: HTMLElement; end: () => void } | undefined;

/**
 * Prepara a onda com a página parada: passa o filtro por um ponto que não se vê, e a placa de vídeo monta o que precisa
 * antes da primeira vez. Devolve como parar.
 */
export function readyWave() {
  if (isStill()) return () => {};
  filter ??= build(ID);
  const drop = Object.assign(document.createElement("i"), { className: "wave-drop" });
  drop.setAttribute("aria-hidden", "true");
  document.body.append(drop);
  filter.set(2, 2, 4, 2);
  drop.style.filter = `url(#${ID})`;
  let drawn = 0;
  const end = () => {
    stop();
    drop.remove();
  };
  const stop = onFrame(() => {
    if ((drawn += 1) > 3) end();
  });
  return end;
}

interface WaveOptions {
  /** De onde ela parte, em fração do bloco. */
  x?: number;
  y?: number;
  /** O empurrão da crista, em pixels. */
  force?: number;
  duration?: number;
}

/** Passa uma onda pelo bloco, no lugar da que estiver passando. */
export function wave(node: HTMLElement | null | undefined, { x = 0.5, y = 0, force = 34, duration = 640 }: WaveOptions = {}) {
  if (!node || isStill() || !matchMedia(FINE).matches || node.offsetWidth === 0) return;
  running?.end();
  const crest = (filter ??= build(ID));
  const [width, height] = [node.offsetWidth, node.offsetHeight];
  const [cx, cy] = [x * width, y * height];
  // A crista só some depois de passar pelo canto mais distante.
  const reach = Math.hypot(Math.max(cx, width - cx), Math.max(cy, height - cy)) / BAND.from;
  const begun = performance.now();
  let on = false;
  const stop = onFrame((now) => {
    const time = Math.min((now - begun) / duration, 1);
    if (time === 1) return end();
    const grown = 1 - (1 - time) ** 2;
    crest.set(cx, cy, 24 + grown * reach, force * Math.sin(Math.PI * Math.sqrt(time)));
    if (!on) node.style.filter = `url(#${ID})`;
    on = true;
  });
  function end() {
    stop();
    node!.style.filter = "";
    if (running?.node === node) running = undefined;
  }
  running = { node, end };
}
