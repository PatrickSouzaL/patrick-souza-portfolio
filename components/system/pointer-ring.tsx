"use client";

import { useEffect, useRef } from "react";
import { Icon, type IconName } from "@/components/icon";
import { onFrame } from "@/lib/frame";

/** O que o anel mostra conforme o lugar. Quem não declara nada em `data-cursor` é link, controle ou só página. */
const marks = { orbit: "orbit", drag: "drag" } as const satisfies Record<string, IconName>;
const CONTROLS = "[data-cursor], [data-lens=lupa], a, button, summary, label, input, select, [role=tab]";

/** Quanto o anel demora a alcançar o ponteiro, e o quanto ele se estica com a velocidade. */
const RATE = 15;
const STRETCH = { by: 0.00042, most: 0.34 };
/** Abaixo desta distância, em pixels, ele chegou, e o laço dorme. */
const ARRIVED = 0.08;

/**
 * Um anel discreto em volta do ponteiro, que diz o que dá para fazer ali: cresce em cima de um link, ganha setas onde se
 * arrasta e uma volta onde se gira. O cursor do sistema continua no lugar: o anel acompanha, e não substitui.
 */
export function PointerRing() {
  const ring = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = ring.current;
    if (!node) return;
    const to = { x: 0, y: 0 };
    const at = { x: 0, y: 0 };
    let last = 0;
    let seen = false;
    let stop: (() => void) | undefined;

    const paint = (now: number) => {
      const seconds = Math.min((now - (last || now - 8)) / 1000, 0.05);
      last = now;
      const share = 1 - Math.exp(-seconds * RATE);
      const [dx, dy] = [(to.x - at.x) * share, (to.y - at.y) * share];
      at.x += dx;
      at.y += dy;
      const pull = Math.min((Math.hypot(dx, dy) / seconds) * STRETCH.by, STRETCH.most);
      const turn = pull > 0.01 ? Math.atan2(dy, dx) : 0;
      node.style.transform = `translate3d(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px, 0) rotate(${turn.toFixed(3)}rad) scale(${(1 + pull).toFixed(3)}, ${(1 - pull * 0.6).toFixed(3)}) rotate(${(-turn).toFixed(3)}rad)`;
      if (Math.hypot(to.x - at.x, to.y - at.y) > ARRIVED) return;
      stop?.();
      stop = undefined;
    };

    const ended = new AbortController();
    const listen = { signal: ended.signal, passive: true } as const;
    const move = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      [to.x, to.y] = [event.clientX, event.clientY];
      if (!seen) [at.x, at.y] = [to.x, to.y];
      seen = true;
      node.dataset.on = "";
      if (stop) return;
      last = 0;
      stop = onFrame(paint);
    };
    const over = (event: PointerEvent) => {
      const spot = event.target instanceof Element ? event.target.closest<HTMLElement>(CONTROLS) : null;
      node.dataset.kind = !spot ? "page" : spot.dataset.lens ? "lens" : (spot.dataset.cursor ?? "link");
    };
    addEventListener("pointermove", move, listen);
    addEventListener("pointerover", over, listen);
    addEventListener("pointerdown", () => (node.dataset.pressed = ""), listen);
    addEventListener("pointerup", () => delete node.dataset.pressed, listen);
    addEventListener("pointercancel", () => delete node.dataset.pressed, listen);
    document.documentElement.addEventListener("pointerleave", () => ((seen = false), delete node.dataset.on), listen);
    return () => {
      ended.abort();
      stop?.();
    };
  }, []);

  return (
    <div ref={ring} aria-hidden="true" className="pointer-ring">
      <span className="pointer-line" />
      {Object.entries(marks).map(([kind, icon]) => (
        <span key={kind} data-mark-of={kind} className="pointer-mark">
          <Icon name={icon} className="size-5" />
        </span>
      ))}
    </div>
  );
}
