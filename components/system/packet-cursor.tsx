"use client";

import { useEffect, useRef } from "react";
import { onFrame } from "@/lib/frame";

const PACKETS = 14;
/** Distância entre um pacote e o próximo, em pixels de caminho. */
const GAP = 13;
/** Tempo parado até o rastro começar a encolher, e quanto ele leva para encolher e para se abrir, em segundos. */
const REST = 60;
const SHRINK = 0.3;
const OPEN = 0.08;

interface Point {
  x: number;
  y: number;
}

/**
 * Pacotes que seguem o ponteiro. Eles andam pelo caminho que ele fez, um atrás do outro, e entram nele quando para.
 * Só existe com mouse, e não recebe clique nenhum.
 */
export function PacketCursor() {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const packets = [...(box.current?.children ?? [])] as HTMLElement[];
    let path: Point[] = [];
    let movedAt = 0;
    let last = 0;
    let pull = 0;
    let stop: (() => void) | undefined;

    const paint = (now: number) => {
      const seconds = Math.min((now - (last || now - 8)) / 1000, 0.05);
      last = now;
      // Parado, o rastro encolhe até o ponteiro engolir o último pacote.
      pull = now - movedAt > REST ? Math.min(pull + seconds / SHRINK, 1) : Math.max(pull - seconds / OPEN, 0);
      let walked = 0;
      let index = path.length - 1;
      const head = path[index];
      if (!head) return;
      packets.forEach((packet, order) => {
        const wanted = (order + 1) * GAP * (1 - pull);
        while (index > 0) {
          const step = Math.hypot(path[index]!.x - path[index - 1]!.x, path[index]!.y - path[index - 1]!.y);
          if (walked + step >= wanted) break;
          walked += step;
          index -= 1;
        }
        const from = path[index]!;
        const to = path[index - 1] ?? from;
        const step = Math.hypot(from.x - to.x, from.y - to.y) || 1;
        const share = Math.min(Math.max((wanted - walked) / step, 0), 1);
        const size = 1 - (order / PACKETS) * 0.6;
        packet.style.transform = `translate3d(${from.x + (to.x - from.x) * share}px, ${from.y + (to.y - from.y) * share}px, 0) scale(${size})`;
        packet.style.opacity = String((1 - order / PACKETS) * (1 - pull) * 0.85);
      });
      // O laço só dorme depois de o último pacote sumir, por mais devagar que os quadros venham.
      if (pull < 1) return;
      stop?.();
      stop = undefined;
      last = 0;
      path = [head];
    };

    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      path.push({ x: event.clientX, y: event.clientY });
      if (path.length > 90) path = path.slice(-60);
      movedAt = performance.now();
      stop ??= onFrame(paint);
    };
    addEventListener("pointermove", move, { passive: true });
    return () => {
      removeEventListener("pointermove", move);
      stop?.();
    };
  }, []);

  return (
    <div ref={box} aria-hidden="true" className="packet-cursor">
      {Array.from({ length: PACKETS }, (_, index) => (
        <i key={index} />
      ))}
    </div>
  );
}
