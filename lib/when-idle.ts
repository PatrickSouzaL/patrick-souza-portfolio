/** Economia de dados ligada: nada é buscado por antecipação. */
export function savesData() {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  return connection?.saveData === true;
}

/** Chama `start` na primeira folga do navegador, ou depois de `timeout` milissegundos. */
export function soon(start: () => void, signal?: AbortSignal, timeout = 400) {
  const run = () => !signal?.aborted && start();
  if ("requestIdleCallback" in window) requestIdleCallback(run, { timeout });
  else setTimeout(run, timeout / 4);
}

/** O mesmo, mas só depois que a página inteira carregou: para o que pode esperar. */
export function whenIdle(start: () => void, signal?: AbortSignal) {
  const idle = () => soon(start, signal, 1500);
  if (document.readyState === "complete") idle();
  else window.addEventListener("load", idle, { once: true, signal });
}
