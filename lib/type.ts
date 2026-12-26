import { onFrame } from "./frame";

/** Tempo por letra: comando é digitado, resposta sai do sistema de uma vez. Antes de cada um há uma pausa curta. */
const PACE = { cmd: 18, out: 3 } as const;
const PAUSE = { cmd: 90, out: 60 } as const;

interface Part {
  shown: Text;
  rest: Element;
  full: string;
  start: number;
  each: number;
}

/**
 * Digita, na ordem, os trechos marcados com `data-type`. O texto já está inteiro na página e continua legível o tempo
 * todo: o que falta digitar fica em um segundo nó, só um pouco mais apagado, e por isso nada muda de lugar.
 */
export function typeOut(root: Element) {
  let clock = 0;
  const parts = [...root.querySelectorAll<HTMLElement>("[data-type]")].flatMap((node): Part[] => {
    const [first, rest] = node.children;
    const shown = first?.firstChild;
    if (!(shown instanceof Text) || !rest) return [];
    const kind = node.dataset.type === "cmd" ? "cmd" : "out";
    const full = shown.data;
    const start = clock + PAUSE[kind];
    clock = start + full.length * PACE[kind];
    shown.data = "";
    rest.textContent = full;
    return [{ shown, rest, full, start, each: PACE[kind] }];
  });
  let current = 0;
  let begun = 0;
  let release = () => {};

  const finish = () => {
    release();
    for (const { shown, rest, full } of parts) {
      shown.data = full;
      rest.textContent = "";
    }
    root.removeAttribute("data-typing");
  };

  return {
    /** Põe para andar. Antes disso, o texto espera inteiro, na intensidade de quem ainda não foi digitado. */
    run() {
      root.setAttribute("data-typing", "");
      release = onFrame((now) => {
        begun ||= now;
        const part = parts[current];
        if (!part) return finish();
        const count = Math.min(Math.max(Math.floor((now - begun - part.start) / part.each), 0), part.full.length);
        if (count !== part.shown.data.length) {
          part.shown.data = part.full.slice(0, count);
          part.rest.textContent = part.full.slice(count);
        }
        if (count === part.full.length) current += 1;
      });
    },
    finish,
  };
}
