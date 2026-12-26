"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { FINE, STILL, useMedia } from "@/lib/use-media";
import { whenIdle } from "@/lib/when-idle";

/**
 * Liga a rolagem dirigida, os planos de profundidade e a óptica das imagens depois que a página assenta, e prepara a placa
 * de vídeo para o que vem adiante. Com movimento reduzido nada disso é buscado. No celular a óptica também não: lente e onda
 * são do mouse, e a rolagem precisa da placa.
 */
export function Choreography() {
  const still = useMedia(STILL, true);
  const path = usePathname();

  useEffect(() => {
    if (still) return;
    const ended = new AbortController();
    const code = Promise.all([import("@/lib/choreography"), import("@/lib/depth"), import("@/lib/warm")]);
    const optics = matchMedia(FINE).matches ? Promise.all([import("@/lib/lens"), import("@/lib/wave")]) : undefined;
    whenIdle(async () => {
      const [[{ perform }, { deepen }, { warmUp }], extra] = await Promise.all([code, optics]);
      if (ended.signal.aborted) return;
      const stops = [perform(), deepen()];
      if (extra) {
        const [{ polish }, { readyWave }] = extra;
        stops.push(polish(), readyWave());
      }
      stops.push(warmUp());
      for (const stop of stops) ended.signal.addEventListener("abort", stop, { once: true });
    }, ended.signal);
    return () => ended.abort();
  }, [still, path]);

  return null;
}
