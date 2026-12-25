import { savesData, whenIdle } from "./when-idle";

/**
 * Portão das ilhas: o código de uma seção é buscado quando ela está a uma tela de distância, ou antes disso, uma ilha
 * por vez, se a abertura já assentou e o navegador está ocioso. Assim a rolagem não paga por ele no caminho.
 * Clique em link e o botão de voltar abrem todos de uma vez, porque a navegação do Next espera as ilhas pendentes.
 */
const gates = new Set<() => void>();
/** A abertura vem primeiro: a cena e a onda de entrada passam antes de qualquer ilha. */
const SETTLE = 2500;
let listening = false;

function openAll() {
  for (const open of [...gates]) open();
}

function warm() {
  const [next] = gates;
  if (!next) return;
  next();
  whenIdle(warm);
}

function listen() {
  if (listening) return;
  listening = true;
  addEventListener("popstate", openAll, true);
  addEventListener("click", (event) => event.target instanceof Element && event.target.closest("a") && openAll(), true);
  if (!savesData()) whenIdle(() => setTimeout(warm, SETTLE));
}

export function near(id: string) {
  return new Promise<void>((resolve) => {
    const target = typeof window === "undefined" ? null : document.getElementById(id);
    if (!target) return resolve();
    listen();
    const open = () => {
      observer.disconnect();
      gates.delete(open);
      resolve();
    };
    const observer = new IntersectionObserver(([entry]) => entry?.isIntersecting && open(), { rootMargin: "100% 0px" });
    gates.add(open);
    observer.observe(target);
  });
}
