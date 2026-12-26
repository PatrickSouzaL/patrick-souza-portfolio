import { page } from "@/lib/frame";
import type { QuietBox } from "./quiet";

/** O que a página conta ao fundo a cada quadro: o que há para ler na tela, e onde estão as molduras das formações. */
export interface Reader {
  /** A página mudou de tamanho: procura os textos e mede de novo. */
  survey: (frames: readonly Element[]) => void;
  boxes: () => QuietBox[];
  frame: (element: Element) => DOMRectReadOnly | undefined;
  stop: () => void;
}

/** Quanto além da tela um texto já conta, em fração da altura dela. */
const MARGIN = 0.12;
/** Fileiras que correm de lado: o que mora nelas anda com o dedo, e não só com a página. */
const STRIPS = ".demo-track, .trail-row";

const textsOf = () => [...document.querySelectorAll<HTMLElement>("[data-quiet]")];
/** O que está em um acordeão fechado tem medida, mas não está na tela: contado, ele apagaria a cena onde não há texto. */
const folded = (text: Element) => text.checkVisibility?.() === false;
const strengthOf = (text: HTMLElement) => Number(text.dataset.quiet) || 0.94;

/** Com o mouse as peças andam cada uma no seu plano: a cada quadro o navegador diz onde está cada uma das que estão à vista. */
export function followPage(): Reader {
  const quiet = new Map<Element, number>();
  const visible = new Set<Element>();
  const watcher = new IntersectionObserver(
    (entries) => entries.forEach(({ target, isIntersecting }) => visible[isIntersecting ? "add" : "delete"](target)),
    { rootMargin: `${MARGIN * 100}% 0px` },
  );
  return {
    survey() {
      const texts = textsOf();
      const present = new Set<Element>(texts);
      for (const text of quiet.keys()) {
        if (present.has(text)) continue;
        watcher.unobserve(text);
        quiet.delete(text);
        visible.delete(text);
      }
      for (const text of texts) {
        if (!quiet.has(text)) watcher.observe(text);
        quiet.set(text, strengthOf(text));
      }
    },
    boxes: () =>
      [...visible].map((text) => {
        const { left, top, right, bottom } = text.getBoundingClientRect();
        return { left, top, right, bottom, strength: quiet.get(text)! };
      }),
    frame: (element) => element.getBoundingClientRect(),
    stop: () => watcher.disconnect(),
  };
}

interface Seat extends QuietBox {
  /** Presa na tela, como o menu: não anda com a página. */
  fixed: boolean;
  strip: Strip | undefined;
}

interface Strip {
  row: HTMLElement;
  /** Quanto a fileira já correu, em pixels. */
  shift: number;
}

/** Onde uma peça mora na página, sem contar o que a move: a camada do LançaQi é medida no lugar dela, mesmo voando até ele. */
function homeOf(element: HTMLElement) {
  let [left, top] = [0, 0];
  for (let node: HTMLElement | null = element; node; node = node.offsetParent as HTMLElement | null) {
    left += node.offsetLeft;
    top += node.offsetTop;
  }
  return new DOMRect(left, top - page.y, element.offsetWidth, element.offsetHeight);
}

/**
 * No toque a página é plana, e quem a move é só a rolagem. Cada texto é medido uma vez, e depois é só descontar quanto a
 * página andou. Perguntar ao navegador a cada quadro custava mais do que desenhar o fundo.
 */
export function chartPage(): Reader {
  const ended = new AbortController();
  const frames = new Map<Element, DOMRectReadOnly>();
  let seats: Seat[] = [];
  let strips: Strip[] = [];

  return {
    survey(wanted) {
      page.y = scrollY;
      page.view = innerHeight;
      const known = new Map(strips.map((strip) => [strip.row, strip]));
      strips = [...document.querySelectorAll<HTMLElement>(STRIPS)].map((row) => {
        const strip = known.get(row) ?? { row, shift: 0 };
        if (!known.has(row)) row.addEventListener("scroll", () => (strip.shift = row.scrollLeft), { passive: true, signal: ended.signal });
        strip.shift = row.scrollLeft;
        return strip;
      });
      seats = textsOf().flatMap((text): Seat[] => {
        const { left, top, right, bottom, width, height } = text.closest("[data-slab]") ? homeOf(text) : text.getBoundingClientRect();
        if (width === 0 || height === 0 || folded(text)) return [];
        const fixed = text.closest(".site-header, .status-bar") !== null;
        const strip = strips.find(({ row }) => row.contains(text));
        const [down, aside] = [fixed ? 0 : page.y, strip?.shift ?? 0];
        return [{ left: left + aside, right: right + aside, top: top + down, bottom: bottom + down, strength: strengthOf(text), fixed, strip }];
      });
      frames.clear();
      for (const element of wanted) {
        const { x, y, width, height } = element.getBoundingClientRect();
        frames.set(element, new DOMRect(x, y + page.y, width, height));
      }
    },
    boxes() {
      const { y, view } = page;
      const [from, to] = [y - view * MARGIN, y + view * (1 + MARGIN)];
      const seen: QuietBox[] = [];
      for (const { left, top, right, bottom, strength, fixed, strip } of seats) {
        if (!fixed && (bottom < from || top > to)) continue;
        const [down, aside] = [fixed ? 0 : y, strip?.shift ?? 0];
        seen.push({ left: left - aside, right: right - aside, top: top - down, bottom: bottom - down, strength });
      }
      return seen;
    },
    frame(element) {
      const home = frames.get(element);
      return home && new DOMRect(home.x, home.y - page.y, home.width, home.height);
    },
    stop: () => ended.abort(),
  };
}
