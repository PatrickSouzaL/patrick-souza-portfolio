/**
 * Quem clica em uma âncora chega nela, e encontra a seção montada. A viagem é a rolagem suave do navegador; aqui ficam o
 * aviso de que ela começou, para o destino não esperar por entrada nenhuma, e a conferência de que ela terminou no lugar.
 */
interface Visitor {
  piece: Element;
  assemble: () => void;
}

const visitors = new Set<Visitor>();
let goal: Element | null = null;

/** A pessoa pediu para ir a uma seção: tudo o que ainda esperava a vez dentro dela aparece já, antes de ela chegar. */
export function visit(element: Element | null) {
  goal = element;
  for (const visitor of visitors) {
    if (!goal?.contains(visitor.piece)) continue;
    visitors.delete(visitor);
    visitor.assemble();
  }
}

/** Avisa quando a seção de uma peça é o destino. Quem se inscreve no meio da viagem é avisado na hora. */
export function onVisit(piece: Element, assemble: () => void) {
  if (goal?.contains(piece)) {
    assemble();
    return () => {};
  }
  const visitor = { piece, assemble };
  visitors.add(visitor);
  return () => void visitors.delete(visitor);
}

/**
 * O elemento a que uma âncora leva, com o `#` ou sem ele. Nenhum nome de seção tem acento, então não há o que decodificar:
 * `decodeURIComponent` lança erro com um endereço malformado, e ele chega de fora.
 */
export const targetOf = (hash: string) => document.getElementById(hash.replace(/^#/, ""));

/** Folga para dar a viagem por terminada, em pixels, e quantas vezes seguidas insistir sem sair do lugar. */
const LANDED = 6;
const TRIES = 3;
/** Sem rolagem por este tempo, em milissegundos, a página parou. */
const SETTLED = 160;
/** Uma viagem que nem começou, porque algo mediu a página no mesmo instante, recomeça depois disto. */
const STALLED = 700;

/**
 * No caminho uma seção pode mudar de tamanho, com o código dela chegando: ao parar, a página confere o lugar e completa o
 * que faltou. Rolar cancela. Devolve como desligar.
 */
export function landings() {
  let heading: Element | null = null;
  let tries = 0;
  let nearest = Infinity;
  let timer: ReturnType<typeof setTimeout>;
  const forget = () => (heading = null);
  const check = () => {
    if (!heading) return;
    const margin = Number.parseFloat(getComputedStyle(heading).scrollMarginTop) + Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
    const left = heading.getBoundingClientRect().top - margin;
    const end = left > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - LANDED;
    if (Math.abs(left) <= LANDED || end) return forget();
    // Quem chegou mais perto desde a última conferência não está preso: a página só engasgou, ou foi medida, no caminho.
    tries = Math.abs(left) < nearest - LANDED ? 1 : tries + 1;
    nearest = Math.min(nearest, Math.abs(left));
    if (tries > TRIES) return forget();
    heading.scrollIntoView();
    // Este pedido também pode ser cortado antes do primeiro passo, e sem passo nenhum a rolagem não avisa: confere de novo.
    wait(STALLED);
  };
  const wait = (delay: number) => {
    clearTimeout(timer);
    timer = setTimeout(check, delay);
  };
  const depart = (event: MouseEvent) => {
    const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href*="#"]') : null;
    if (!link || link.pathname !== location.pathname || event.ctrlKey || event.metaKey || event.shiftKey) return;
    heading = targetOf(link.hash);
    tries = 0;
    nearest = Infinity;
    visit(heading);
    wait(STALLED);
  };
  const ended = new AbortController();
  const listen = { signal: ended.signal, passive: true } as const;
  addEventListener("click", depart, { ...listen, capture: true });
  addEventListener("scroll", () => heading && wait(SETTLED), listen);
  for (const type of ["wheel", "touchstart", "keydown", "pointerdown"]) addEventListener(type, forget, listen);
  return () => {
    clearTimeout(timer);
    ended.abort();
  };
}
