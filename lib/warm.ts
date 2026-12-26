import { onFrame } from "./frame";
import { savesData } from "./when-idle";

/*
 * Cada desenho diferente pede à placa de vídeo um programa, montado na primeira vez em que aparece. Numa página cheia de
 * peças isso cairia no meio da rolagem, e é o que faz a primeira visita engasgar. Aqui, com a página parada, uma cópia de
 * cada bloco marcado com `data-warm` passa por um canto da tela, pequena e transparente demais para ser vista, e a placa
 * monta tudo antes. O navegador desenha a cópia em tamanho real e só a encolhe na hora de mostrar: os programas são os mesmos.
 */

/** A página tem de estar parada há este tempo, em milissegundos: quem está rolando não disputa a placa com isto. */
const CALM = 500;
/** Por quantos quadros cada cópia fica na tela, e quanto se espera por uma imagem dela, em milissegundos. */
const SHOWN = 3;
const PATIENCE = 1200;

const wait = (time: number) => new Promise((done) => setTimeout(done, time));

const frames = (count: number) =>
  new Promise<void>((done) => {
    let left = count;
    const stop = onFrame(() => {
      if ((left -= 1) > 0) return;
      stop();
      done();
    });
  });

function copyOf(block: HTMLElement) {
  const copy = block.cloneNode(true) as HTMLElement;
  for (const item of copy.querySelectorAll("canvas, script")) item.remove();
  for (const item of [copy, ...copy.querySelectorAll("[data-reveal]")]) item.removeAttribute("data-reveal");
  for (const image of copy.querySelectorAll("img")) image.loading = "eager";
  copy.style.width = `${block.offsetWidth}px`;
  return copy;
}

/** Aquece os blocos marcados, um de cada vez. Devolve como parar. */
export function warmUp() {
  const ended = new AbortController();
  const { signal } = ended;
  if (savesData()) return () => {};

  // A cópia mora em uma árvore à parte: nem busca na página, nem leitor de tela, nem teclado chega nela.
  const host = Object.assign(document.createElement("div"), { className: "warm", inert: true });
  host.setAttribute("aria-hidden", "true");
  const room = host.attachShadow({ mode: "closed" });
  const stage = Object.assign(document.createElement("div"), { className: "warming" });

  let movedAt = performance.now();
  for (const type of ["scroll", "pointerdown", "keydown"]) addEventListener(type, () => (movedAt = performance.now()), { signal, passive: true });
  const calm = async () => {
    while (!signal.aborted && (document.hidden || performance.now() - movedAt < CALM)) await wait(CALM / 2);
  };

  async function run() {
    await calm();
    const sheets = [...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')].map((link) => link.cloneNode() as HTMLLinkElement);
    const styled = Promise.all(sheets.map((sheet) => new Promise((done) => (sheet.onload = sheet.onerror = done))));
    // Com o mesmo atributo da página, quem se move também aqui tem camada própria, desenhada em tamanho real.
    stage.dataset.planes = document.documentElement.dataset.planes;
    room.append(...sheets, stage);
    document.body.append(host);
    await styled;
    for (const block of document.querySelectorAll<HTMLElement>("[data-warm]")) {
      await calm();
      if (signal.aborted) break;
      // Quem já está na tela, ou ficou para trás, já foi desenhado.
      if (block.getBoundingClientRect().top < innerHeight) continue;
      const copy = copyOf(block);
      stage.replaceChildren(copy);
      const ready = Promise.all([...copy.querySelectorAll("img")].map((image) => image.decode().catch(() => {})));
      await Promise.race([ready, wait(PATIENCE)]);
      await frames(SHOWN);
      stage.replaceChildren();
    }
    host.remove();
  }
  void run();
  return () => {
    ended.abort();
    host.remove();
  };
}
