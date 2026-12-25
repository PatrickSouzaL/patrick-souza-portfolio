import { useRef } from "react";
import { useLive } from "@/lib/ambient";

interface DriftProps {
  /** Valor central: é o que está no HTML e o que fica com movimento reduzido. */
  value: number;
  /** Quanto pode se afastar do centro, para cada lado. */
  spread: number;
  /** Maior passo entre uma leitura e a próxima. */
  step?: number;
  /** Intervalo entre leituras, em milissegundos. */
  every: number;
  format: (value: number) => string;
}

/** Leitura que oscila de leve enquanto o relatório está em cena, como em um painel ao vivo. A troca é direto no nó. */
export function Drift({ value, spread, step = spread, every, format }: DriftProps) {
  const node = useRef<HTMLSpanElement>(null);

  useLive(node, () => {
    let current = value;
    const timer = setInterval(() => {
      const next = current + Math.round((Math.random() * 2 - 1) * step);
      current = Math.min(Math.max(next, value - spread), value + spread);
      const text = node.current?.firstChild;
      if (text) text.nodeValue = format(current);
    }, every);
    return () => clearInterval(timer);
  });

  return <span ref={node}>{format(value)}</span>;
}
