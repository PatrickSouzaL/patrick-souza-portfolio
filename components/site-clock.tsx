"use client";

import { useEffect, useRef } from "react";
import { isStill } from "@/lib/motion";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** Belo Horizonte fica em UTC−3 o ano todo: o horário de verão acabou em 2019. */
const OFFSET = -3 * HOUR;

/** O trecho `HH:MM:SS` de um instante em UTC. Com movimento reduzido, só horas e minutos. */
const clock = (time: number, still: boolean) => new Date(time).toISOString().slice(11, still ? 16 : 19);

interface SiteClockProps {
  /** Quando esta versão foi gerada, em milissegundos. */
  since: number;
  place: string;
  age: string;
}

/**
 * Hora local e há quanto tempo esta versão está no ar. O relógio só anda com o rodapé à vista, e a troca é direto no
 * texto. No HTML, que é fixo, não há hora certa para mostrar: o lugar fica reservado, sem número inventado.
 */
export function SiteClock({ since, place, age }: SiteClockProps) {
  const root = useRef<HTMLParagraphElement>(null);
  const now = useRef<HTMLSpanElement>(null);
  const uptime = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const line = root.current;
    if (!line) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    const tick = () => {
      if (document.hidden) return;
      const time = Date.now();
      const still = isStill();
      const elapsed = Math.max(time - since, 0);
      if (now.current) now.current.textContent = clock(time + OFFSET, still);
      if (uptime.current) uptime.current.textContent = `${Math.floor(elapsed / DAY)} d ${clock(elapsed % DAY, still)}`;
      line.dataset.ready = "true";
    };
    const observer = new IntersectionObserver(([entry]) => {
      clearInterval(timer);
      if (!entry?.isIntersecting) return;
      tick();
      timer = setInterval(tick, 1000);
    });
    observer.observe(line);
    return () => {
      observer.disconnect();
      clearInterval(timer);
    };
  }, [since]);

  return (
    <p ref={root} className="site-clock">
      <span>
        <span ref={now} className="site-clock-now" /> {place}
      </span>
      <span>
        {age} <span ref={uptime} className="site-clock-age" />
      </span>
    </p>
  );
}
