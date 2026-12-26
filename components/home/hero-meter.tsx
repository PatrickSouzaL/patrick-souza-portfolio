"use client";

import { useEffect, useRef } from "react";
import type { Ui } from "@/content/dictionary";
import { fill } from "@/lib/fill";
import { formatCount } from "@/lib/format";
import type { Locale } from "@/lib/locale";
import { onLit } from "@/lib/system";

/**
 * Parado, diz o que são os pinos e convida a passar a mão; mexendo, conta quantos testes estão acesos em volta dela. Cada
 * pino é um teste automatizado de verdade. Só aparece com o fundo vivo no ar.
 */
export function HeroMeter({ text, total, locale }: { text: Ui["hero"]; total: number; locale: Locale }) {
  const root = useRef<HTMLDivElement>(null);
  const count = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let shown = 0;
    const all = formatCount(total, locale);
    return onLit((share) => {
      const lit = Math.round(share * total);
      if (lit === shown) return;
      shown = lit;
      root.current?.toggleAttribute("data-rest", lit === 0);
      // Ao apagar, o último número sai como estava: a contagem não termina em um zero que ninguém pediu.
      if (lit > 0 && count.current) count.current.textContent = fill(text.lit, { count: formatCount(lit, locale), total: all });
    });
  }, [text, total, locale]);

  return (
    <div ref={root} aria-hidden="true" data-rest="" className="hero-meter">
      <p data-quiet="1" className="hero-meter-line">
        <span className="hero-meter-hint font-sans">
          <span className="pointer-coarse:hidden">{text.mouse}</span>
          <span className="pointer-fine:hidden">{text.touch}</span>
        </span>
        <span ref={count} className="hero-meter-count" />
      </p>
    </div>
  );
}
