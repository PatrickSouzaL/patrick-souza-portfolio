import { FINE } from "./use-media";

/**
 * O caminho da página: as seções na ordem em que a rolagem passa por elas, medidas uma vez e refeitas quando a página
 * muda de tamanho. O fundo, o trilho de pacotes e a barra de estado consultam a mesma medida.
 */
export interface Stop {
  element: HTMLElement;
  id: string;
  top: number;
  height: number;
}

type Listener = (stops: readonly Stop[]) => void;

const listeners = new Set<Listener>();
let stops: readonly Stop[] = [];
let sizes: ResizeObserver | undefined;
let queued = 0;

/** Mede de novo, uma vez por quadro no máximo. */
export function survey() {
  queued ||= requestAnimationFrame(() => {
    queued = 0;
    const shift = scrollY;
    stops = [...document.querySelectorAll<HTMLElement>("main[data-stop], main [data-stop]")].map((element) => {
      const { top, height } = element.getBoundingClientRect();
      return { element, id: element.dataset.stop!, top: top + shift, height };
    });
    for (const listener of listeners) listener(stops);
  });
}

/** No celular a barra de endereço abre e fecha no meio da rolagem, e só muda a altura da janela: a página é a mesma. */
let width = 0;
function resized() {
  if (innerWidth === width && !matchMedia(FINE).matches) return;
  width = innerWidth;
  survey();
}

export function onRoute(listener: Listener) {
  listeners.add(listener);
  if (!sizes) {
    sizes = new ResizeObserver(survey);
    sizes.observe(document.body);
    width = innerWidth;
    addEventListener("resize", resized);
  }
  if (stops.length > 0) listener(stops);
  else survey();
  return () => void listeners.delete(listener);
}

/** Altura da linha de leitura, em fração da tela: a seção que passa por ela é a que a pessoa está lendo. */
export const READING_LINE = 0.42;

/** Seção que está sendo lida e quanto dela já passou, em um número só: 2,4 é 40% da terceira. */
export function reading(route: readonly Stop[], line = scrollY + innerHeight * READING_LINE) {
  const index = Math.max(
    route.findLastIndex((stop) => stop.top <= line),
    0,
  );
  const stop = route[index];
  return stop ? index + Math.min(Math.max((line - stop.top) / stop.height, 0), 1) : 0;
}
