import { onFrame } from "./frame";
import { STILL } from "./use-media";

/** A mesma gramática de `app/globals.css`, para o que o CSS não sabe sequenciar. */
export const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
export const MICRO = 150;
export const REVEAL = 500;
export const SIGNATURE = 900;

export const isStill = () => matchMedia(STILL).matches;

/** Trinta trocas por segundo: mais que isso ninguém lê, e cada troca de texto refaz a página por um quadro. */
const COUNT_STEP = 1000 / 30;

interface Cue {
  /** Quando entra, em milissegundos. */
  at?: number;
  duration?: number;
  easing?: string;
}

/** Uma passada: junta as animações e os contadores de uma sequência, para poder encerrar tudo de uma vez. */
export class Sequence {
  private stops: Array<() => void> = [];

  /**
   * Só `transform` e `opacity`, e o estado final é sempre o que já está na página. Quem espera a vez fica apagado e
   * parado: uma animação à espera já prende uma camada da tela, e a sequência inteira teria dezenas delas.
   */
  add(targets: readonly HTMLElement[], frames: Keyframe[], { at = 0, duration = REVEAL, easing = EASE }: Cue = {}) {
    const shade = (opacity: string) => targets.forEach((target) => (target.style.opacity = opacity));
    const start = () => {
      shade("");
      for (const target of targets) {
        const animation = target.animate(frames, { duration, easing });
        this.stops.push(() => animation.cancel());
      }
    };
    if (at === 0) return start();
    shade("0");
    this.after(at, start);
    this.stops.push(() => shade(""));
  }

  /** Chama `paint` de 0 a 1 durante a contagem, e garante a última chamada em 1. */
  count(duration: number, paint: (progress: number) => void) {
    let start = 0;
    let painted = 0;
    paint(0);
    const release = onFrame((now) => {
      // O relógio nasce no primeiro quadro. Marcado no clique, daria tempo negativo: o quadro começa antes do evento que ele entrega.
      if (!start) start = painted = now;
      const progress = Math.min((now - start) / duration, 1);
      if (progress === 1) release();
      if (progress === 1 || now - painted >= COUNT_STEP) {
        painted = now;
        paint(progress);
      }
    });
    this.stops.push(() => {
      release();
      paint(1);
    });
  }

  after(delay: number, action: () => void) {
    const timer = setTimeout(action, delay);
    this.stops.push(() => clearTimeout(timer));
  }

  stop() {
    for (const stop of this.stops.splice(0)) stop();
  }
}
