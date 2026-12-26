/**
 * Para onde a cena se inclina, de -1 a 1 nos dois eixos, contando do meio da tela para a direita e para baixo. É um
 * lugar só para a página inteira, e quem manda nele é o mouse. No celular ninguém o move: o dedo está ali para rolar a
 * página, e a inclinação do aparelho é outra coisa, que só algumas cenas ouvem (`lib/sensor.ts`).
 */
export const gaze = { x: 0, y: 0 };

const clamp = (value: number) => Math.min(Math.max(value, -1), 1);

/** Começa a seguir o mouse. `onMove` avisa que há o que acompanhar. Devolve como parar. */
export function watchGaze(onMove: () => void) {
  const ended = new AbortController();
  const listen = { signal: ended.signal, passive: true } as const;
  addEventListener(
    "pointermove",
    ({ clientX, clientY, pointerType }) => {
      if (pointerType === "touch") return;
      gaze.x = clamp((clientX / innerWidth) * 2 - 1);
      gaze.y = clamp((clientY / innerHeight) * 2 - 1);
      onMove();
    },
    listen,
  );
  document.documentElement.addEventListener(
    "pointerleave",
    () => {
      gaze.x = gaze.y = 0;
      onMove();
    },
    listen,
  );
  return () => {
    ended.abort();
    gaze.x = gaze.y = 0;
  };
}
