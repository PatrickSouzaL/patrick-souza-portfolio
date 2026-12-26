"use client";

import { type RefObject, useEffect, useRef, useState } from "react";
import type { Ui } from "@/content/dictionary";
import { isStill } from "@/lib/motion";
import { Icon } from "./icon";

/** Folga para dar a fileira por encostada em uma ponta, em pixels. */
const EDGE = 4;

/** Onde a rolagem para em cada item. O último pode não chegar à margem: para ele, vale o fim da fileira. */
function stops(row: HTMLElement) {
  const { left } = row.getBoundingClientRect();
  const inset = Number.parseFloat(getComputedStyle(row).scrollPaddingLeft) || 0;
  const most = row.scrollWidth - row.clientWidth;
  const list = row.querySelector<HTMLElement>(":scope > ol") ?? row;
  return ([...list.children] as HTMLElement[]).map((item) => {
    const box = item.getBoundingClientRect();
    const start = box.left - left + row.scrollLeft;
    const middle = getComputedStyle(item).scrollSnapAlign.startsWith("center");
    return Math.min(Math.max(middle ? start + (box.width - row.clientWidth) / 2 : start - inset, 0), most);
  });
}

interface PagerProps {
  /** A fileira que corre de lado. */
  row: RefObject<HTMLElement | null>;
  /** Quantos itens, quando cada um toma a tela: a régua anda de um em um. */
  count?: number;
  /** O que há na fileira e o nome das duas setas, onde não há outro jeito de pular de um item para o outro. */
  arrows?: { label: string; text: Ui["pager"] };
  /** Muda quando a fileira ganha ou perde itens, para medir de novo. */
  version?: unknown;
  className?: string;
}

/**
 * Diz que uma fileira tem mais do que a tela mostra: uma régua que anda com o dedo e, onde falta outro caminho, a posição e
 * duas setas, para quem não quer ou não pode arrastar. Onde tudo cabe, some.
 */
export function Pager({ row, count, arrows, version, className = "" }: PagerProps) {
  const thumb = useRef<HTMLSpanElement>(null);
  /** A viagem que a última seta pediu, enquanto a fileira não chega: dois toques seguidos andam dois itens. */
  const trip = useRef<{ from: number; to: number }>(undefined);
  const [at, setAt] = useState({ index: 0, start: true, end: false, fits: false });

  useEffect(() => {
    const list = row.current;
    if (!list) return;
    const read = () => {
      const most = list.scrollWidth - list.clientWidth;
      const here = Math.min(Math.max(list.scrollLeft, 0), most);
      if (trip.current && Math.abs(trip.current.to - here) <= EDGE) trip.current = undefined;
      const away = count ? stops(list).map((stop) => Math.abs(stop - here)) : [0];
      const next = { index: away.indexOf(Math.min(...away)), start: here <= EDGE, end: here >= most - EDGE, fits: most <= EDGE };
      setAt((now) => ((Object.keys(next) as (keyof typeof next)[]).every((key) => now[key] === next[key]) ? now : next));
      list.toggleAttribute("data-before", !next.start);
      list.toggleAttribute("data-after", !next.end);
      if (!thumb.current || next.fits) return;
      const share = count ? 1 / count : list.clientWidth / list.scrollWidth;
      thumb.current.style.width = `${share * 100}%`;
      thumb.current.style.transform = `translateX(${(here / most) * (1 / share - 1) * 100}%)`;
    };
    // A mão que pega a fileira no meio do caminho, ou a viagem que parou antes, valem mais do que o destino.
    const free = () => {
      trip.current = undefined;
    };
    // O aviso de que a viagem anterior acabou pode chegar com a nova já pedida: nele, a fileira ainda nem saiu do lugar.
    const stopped = () => {
      if (trip.current && Math.abs(list.scrollLeft - trip.current.from) > EDGE) free();
    };
    read();
    list.addEventListener("scroll", read, { passive: true });
    list.addEventListener("scrollend", stopped);
    list.addEventListener("pointerdown", free, { passive: true });
    const resized = new ResizeObserver(read);
    resized.observe(list);
    return () => {
      list.removeEventListener("scroll", read);
      list.removeEventListener("scrollend", stopped);
      list.removeEventListener("pointerdown", free);
      resized.disconnect();
    };
  }, [row, count, version]);

  function go(way: 1 | -1) {
    const list = row.current;
    if (!list) return;
    const from = trip.current?.to ?? list.scrollLeft;
    const target = stops(list)
      .filter((stop) => (stop - from) * way > EDGE)
      .at(way > 0 ? 0 : -1);
    if (target === undefined) return;
    trip.current = { from: list.scrollLeft, to: target };
    list.scrollTo({ left: target, behavior: isStill() ? "instant" : "smooth" });
  }

  return (
    <div data-fits={at.fits} className={`pager ${className}`}>
      <span aria-hidden="true" className="pager-track">
        <span ref={thumb} style={{ width: `${100 / (count ?? 3)}%` }} />
      </span>
      {arrows && (
        <div role="group" aria-label={arrows.label} className="pager-steps">
          <span aria-hidden="true" className="pager-count">
            {at.index + 1}/{count}
          </span>
          {([-1, 1] as const).map((way) => (
            <button key={way} type="button" aria-disabled={way < 0 ? at.start : at.end} onClick={() => go(way)} className="pager-step">
              <Icon name="chevron" className={`size-5 ${way < 0 ? "rotate-90" : "-rotate-90"}`} />
              <span className="sr-only">{way < 0 ? arrows.text.previous : arrows.text.next}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
