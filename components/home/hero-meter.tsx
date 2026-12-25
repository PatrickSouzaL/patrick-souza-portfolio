"use client";

import { useEffect, useRef } from "react";
import type { Ui } from "@/content/dictionary";
import { fill } from "@/lib/fill";
import { formatCount } from "@/lib/format";
import type { Locale } from "@/lib/locale";
import { notice, onLit, signal } from "@/lib/system";

/** Com esta parte do campo acesa, o que falta acende junto: a suíte fecha verde. */
const ALMOST = 0.9;
/** Abaixo disto ninguém está mexendo no relevo: no celular, o convite toma o lugar da contagem. */
const REST = 0.005;

/**
 * Quantos testes o visitante já acendeu no relevo. Cada pino é um teste automatizado de verdade, e a contagem é a dos
 * pinos acesos naquele instante: eles se apagam em segundos. Só aparece com o fundo vivo no ar.
 */
export function HeroMeter({ text, total, locale }: { text: Ui["hero"]; total: number; locale: Locale }) {
  const root = useRef<HTMLDivElement>(null);
  const count = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let shown = -1;
    let closed = false;
    const all = formatCount(total, locale);
    return onLit((share) => {
      const lit = Math.round(share * total);
      if (lit === shown) return;
      shown = lit;
      root.current?.toggleAttribute("data-rest", share < REST);
      if (count.current) count.current.textContent = fill(text.lit, { count: formatCount(lit, locale), total: all });
      if (bar.current) bar.current.style.transform = `scaleX(${share})`;
      if (share > ALMOST && !closed) {
        closed = true;
        signal("complete");
        notice(fill(text.complete, { total: all }));
      }
      if (share < 0.4) closed = false;
    });
  }, [text, total, locale]);

  return (
    <div ref={root} aria-hidden="true" className="hero-meter">
      <p data-quiet="1" className="hero-meter-line">
        <span ref={count} className="hero-meter-count" />
        <span className="hero-meter-hint">
          <span className="pointer-coarse:hidden">{text.mouse}</span>
          <span className="pointer-fine:hidden">{text.touch}</span>
        </span>
      </p>
      <span className="hero-meter-bar">
        <span ref={bar} />
      </span>
    </div>
  );
}
