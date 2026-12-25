type Step = (now: number) => void;

/** Um relógio só para a página: quem se mexe por script entra nesta fila, e ela para quando esvazia. */
const steps = new Set<Step>();
let frame = 0;

function run(now: number) {
  frame = requestAnimationFrame(run);
  for (const step of steps) step(now);
}

/** Chama `step` a cada quadro, até a função devolvida ser chamada. */
export function onFrame(step: Step) {
  steps.add(step);
  frame ||= requestAnimationFrame(run);
  return () => {
    steps.delete(step);
    if (steps.size > 0) return;
    cancelAnimationFrame(frame);
    frame = 0;
  };
}
