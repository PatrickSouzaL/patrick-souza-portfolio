type Step = (now: number) => void;

/** O relógio do GSAP, quando ele está na página. */
export interface Ticker {
  add: (run: () => void, once?: boolean, first?: boolean) => unknown;
  remove: (run: () => void) => unknown;
}

/** Um relógio só para a página: quem se mexe por script entra nesta fila, e ela para quando esvazia. */
const lead = new Set<Step>();
const steps = new Set<Step>();
let ticker: Ticker | undefined;
let frame = 0;
let running = false;

function run() {
  // Aba oculta: nada se move nem se desenha, mesmo que o navegador ainda chame.
  if (document.hidden) return;
  const now = performance.now();
  for (const step of lead) step(now);
  for (const step of steps) step(now);
}

function loop() {
  frame = requestAnimationFrame(loop);
  run();
}

function start() {
  if (running) return;
  running = true;
  if (ticker) ticker.add(run, false, true);
  else frame = requestAnimationFrame(loop);
}

function stop() {
  running = false;
  cancelAnimationFrame(frame);
  ticker?.remove(run);
}

/**
 * Chama `step` a cada quadro, até a função devolvida ser chamada. `first` é só para quem move a página: o resto do
 * quadro já encontra a rolagem no lugar novo.
 */
export function onFrame(step: Step, first = false) {
  const queue = first ? lead : steps;
  queue.add(step);
  start();
  return () => {
    queue.delete(step);
    if (lead.size + steps.size === 0) stop();
  };
}

/** Passa a fila para o relógio do GSAP: com ele na página, continua existindo um só `requestAnimationFrame`. */
export function hostFrames(host: Ticker) {
  if (ticker === host) return;
  const busy = running;
  if (busy) stop();
  ticker = host;
  if (busy) start();
}
