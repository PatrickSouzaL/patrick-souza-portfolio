"use client";

import { type FocusEvent, type PointerEvent, type ReactNode, useState } from "react";

/** A linha da lista em que o evento aconteceu, a partir de zero. */
function rowOf(target: EventTarget) {
  const row = target instanceof Element ? target.closest("li") : null;
  return row?.parentElement ? [...row.parentElement.children].indexOf(row) : -1;
}

/**
 * Reveza a prova ao lado da lista. Quem conta o tempo é a própria barra de progresso: ela é uma animação do CSS que só
 * corre com a seção em cena, e quando termina passa a vez. Apontar ou focar uma linha para o revezamento nela.
 */
export function Rotation({ rows, className, children }: { rows: number; className: string; children: ReactNode }) {
  const [turn, setTurn] = useState(0);
  const [held, setHeld] = useState(false);

  function hold(event: PointerEvent | FocusEvent) {
    const row = rowOf(event.target);
    if (row < 0) return;
    setTurn(row);
    setHeld(true);
  }

  return (
    <div
      data-ambient="servidor"
      data-turn={turn}
      data-held={held}
      onAnimationEnd={(event) => event.animationName === "revezar" && setTurn((turn + 1) % rows)}
      onPointerOver={(event) => event.pointerType === "mouse" && hold(event)}
      onPointerOut={(event) => event.pointerType === "mouse" && setHeld(false)}
      onFocus={(event) => event.target.matches(":focus-visible") && hold(event)}
      onBlur={() => setHeld(false)}
      className={className}
    >
      {children}
    </div>
  );
}
