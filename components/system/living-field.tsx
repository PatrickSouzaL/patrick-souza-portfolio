"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { survey } from "@/lib/route";
import { FINE, STILL, useMedia } from "@/lib/use-media";
import { savesData, soon } from "@/lib/when-idle";

/** Economia de dados ou máquina muito modesta: ficam as imagens paradas de cada seção. */
const worthIt = () => !savesData() && navigator.hardwareConcurrency > 2;

/**
 * O fundo vivo, atrás de todas as páginas. `data-field` no `<html>` diz em que pé ele está: `starting`, `live` ou
 * `still`. No último, e sem script, o CSS mostra as imagens paradas (`SceneStill`), que são quadros da mesma cena. A da
 * abertura já está na tela enquanto esta se prepara: ninguém espera olhando para o preto.
 */
export function LivingField({ pins }: { pins: { wide: number; phone: number } }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const still = useMedia(STILL, true);
  const tall = useMedia("(max-aspect-ratio: 4/5)");
  const path = usePathname();

  useEffect(() => {
    const root = document.documentElement;
    const rest = () => (root.dataset.field = "still");
    if (still || !worthIt()) {
      rest();
      return;
    }
    root.dataset.field = "starting";
    const ended = new AbortController();
    const code = import("@/components/field/director");
    soon(async () => {
      const { direct } = await code;
      if (ended.signal.aborted || !canvas.current) return;
      const director = direct({
        canvas: canvas.current,
        pins: tall ? pins.phone : pins.wide,
        tall,
        touch: !matchMedia(FINE).matches,
        onLive: () => (root.dataset.field = "live"),
        onLost: () => {
          rest();
          director?.stop();
        },
      });
      if (!director) return rest();
      ended.signal.addEventListener("abort", director.stop, { once: true });
    }, ended.signal);
    return () => ended.abort();
  }, [still, tall, pins.wide, pins.phone]);

  useEffect(survey, [path]);

  // Um contexto de vídeo solto não volta: ao mudar de formato, a tela é outra.
  return <canvas key={String(tall)} ref={canvas} aria-hidden="true" className="field" />;
}
