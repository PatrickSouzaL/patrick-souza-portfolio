/** Economia de dados ligada: nada é buscado por antecipação. */
export function savesData() {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  return connection?.saveData === true;
}

/** Chama `start` depois que a página carregou e o navegador ficou sem o que fazer. */
export function whenIdle(start: () => void, signal?: AbortSignal) {
  const run = () => !signal?.aborted && start();
  const idle = () => {
    if ("requestIdleCallback" in window) requestIdleCallback(run, { timeout: 1500 });
    else setTimeout(run, 400);
  };
  if (document.readyState === "complete") idle();
  else window.addEventListener("load", idle, { once: true, signal });
}
