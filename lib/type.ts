import { onFrame } from "./frame";

/** Tempo por letra: comando é digitado, resposta sai do sistema de uma vez. Antes e depois de cada um há uma pausa. */
const PACE = { cmd: 46, out: 10 } as const;
const PAUSE = { cmd: 420, out: 260 } as const;

interface Part {
  shown: Text;
  rest: Element;
  full: string;
  start: number;
  each: number;
  kind: keyof typeof PACE;
}

/**
 * Digita, na ordem, os trechos marcados com `data-type`. O texto já está inteiro no HTML: o que falta digitar vai para
 * um segundo nó, invisível, e por isso nada muda de lugar. `onEnter` avisa o fim de cada comando.
 */
export function typeOut(root: Element, onEnter?: () => void) {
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
    return [{ shown, rest, full, start, each: PACE[kind], kind }];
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
    /** Põe para andar. Antes disso, a página espera com o terminal vazio. */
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
        if (count < part.full.length) return;
        if (part.kind === "cmd") onEnter?.();
        current += 1;
      });
    },
    finish,
  };
}
