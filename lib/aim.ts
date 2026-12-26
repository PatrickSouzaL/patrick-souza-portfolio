import { onFrame } from "./frame.ts";

/*
 * Quem sai de uma linha para ler o painel ao lado passa por cima de outras linhas no caminho. Trocar de assunto a cada
 * uma delas troca o painel antes de a pessoa chegar. Aqui se olha a direção da mão: a caminho do painel, a troca espera,
 * e só acontece se a mão parar na linha nova.
 */

interface Spot {
  x: number;
  y: number;
}

interface Box {
  left: number;
  top: number;
  bottom: number;
}

/** Quanto do caminho recente conta para a direção, em milissegundos, e o mínimo andado, em pixels, para haver uma. */
const RECENT = 140;
const LEAST = 5;
/** Quanto se espera antes de olhar de novo para onde a mão vai, em milissegundos. */
const DOUBT = 160;
/** Em uma página atrasada, o movimento só chega junto com o quadro. A mão só parou se passaram dois sem notícia dela. */
const PATIENCE = 2;
/** A mira não é exata: vale chegar perto do painel, em pixels acima e abaixo dele. */
const SLACK = 48;

/** A reta de `from` a `to` entra pela borda esquerda da peça? */
export function headsFor(from: Spot, to: Spot, box: Box) {
  const dx = to.x - from.x;
  if (dx <= 0 || to.x >= box.left || Math.hypot(dx, to.y - from.y) < LEAST) return false;
  const y = to.y + ((to.y - from.y) / dx) * (box.left - to.x);
  return y >= box.top - SLACK && y <= box.bottom + SLACK;
}

/** Acompanha a mão e decide se uma troca vale já ou espera. `panel` é a peça para onde a pessoa pode estar indo. */
export class Aim {
  private readonly panel: () => Element | null | undefined;
  private readonly trail: Array<Spot & { at: number }> = [];
  private timer: ReturnType<typeof setTimeout> | undefined;
  private watch: (() => void) | undefined;

  constructor(panel: () => Element | null | undefined) {
    this.panel = panel;
  }

  move({ clientX: x, clientY: y }: { clientX: number; clientY: number }) {
    const at = performance.now();
    this.trail.push({ x, y, at });
    while (this.trail.length > 2 && at - this.trail[0]!.at > RECENT) this.trail.shift();
  }

  /** A mão chegou a outra linha, no ponto do último `move`: `apply` troca o painel, já ou quando ela parar ali. */
  choose(apply: () => void) {
    this.cancel();
    if (!this.underway()) return apply();
    this.timer = setTimeout(() => {
      let left = PATIENCE;
      this.watch = onFrame(() => {
        left -= 1;
        if (left === 0) this.choose(apply);
      });
    }, DOUBT);
  }

  cancel() {
    clearTimeout(this.timer);
    this.watch?.();
  }

  private underway() {
    const to = this.trail.at(-1);
    // Faz tempo que ela não anda: parou, e é aqui que a pessoa quer estar.
    if (!to || performance.now() - to.at > RECENT) return false;
    // Uma mão aos trancos deixa um ponto só no caminho recente: vale então o anterior, de quando for.
    const from = this.trail.find((spot) => spot !== to && to.at - spot.at <= RECENT) ?? this.trail.at(-2);
    const box = this.panel()?.getBoundingClientRect();
    return Boolean(from && box?.width && headsFor(from, to, box));
  }
}
