"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { STILL, useMedia } from "@/lib/use-media";
import { whenIdle } from "@/lib/when-idle";

/** Liga a rolagem dirigida, os planos de profundidade e a óptica das imagens depois que a página assenta. Com movimento reduzido nem são buscados. */
export function Choreography() {
  const still = useMedia(STILL, true);
  const path = usePathname();

  useEffect(() => {
    if (still) return;
    const ended = new AbortController();
    const code = Promise.all([import("@/lib/choreography"), import("@/lib/depth"), import("@/lib/lens"), import("@/lib/wave"), import("@/lib/warm")]);
    whenIdle(async () => {
      const [{ perform }, { deepen }, { polish }, { readyWave }, { warmUp }] = await code;
      if (ended.signal.aborted) return;
      for (const stop of [perform(), deepen(), polish(), readyWave(), warmUp()]) ended.signal.addEventListener("abort", stop, { once: true });
    }, ended.signal);
    return () => ended.abort();
  }, [still, path]);

  return null;
}
