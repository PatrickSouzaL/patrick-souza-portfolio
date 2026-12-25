"use client";

import { type ReactNode, useEffect, useRef } from "react";
import type { SceneName, Vec3 } from "@/components/field/scenes";
import { trackers } from "@/lib/system";

interface SpotsProps {
  scene: SceneName;
  /** Um ponto da formação para cada filho, na mesma ordem. Precisa ser constante. */
  points: readonly Vec3[];
  children: ReactNode;
}

/**
 * Rótulos presos às peças do fundo vivo: a cada quadro o motor diz onde cada ponto da formação está na tela. A camada é
 * fixa, como o fundo, para os dois nunca se descolarem na rolagem. É figura: a página diz o mesmo em texto.
 */
export function Spots({ scene, points, children }: SpotsProps) {
  const layer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = layer.current;
    if (!node) return;
    let last = -1;
    const tracker = {
      scene,
      points,
      paint(places: Float32Array, shown: number) {
        const opacity = Math.min(Math.max((shown - 0.72) / 0.24, 0), 1);
        if (opacity !== last) {
          last = opacity;
          node.style.opacity = opacity.toFixed(3);
          node.style.visibility = opacity > 0 ? "visible" : "hidden";
        }
        if (opacity === 0) return;
        let far = Infinity;
        for (let at = 2; at < places.length; at += 3) far = Math.min(far, places[at]!);
        points.forEach((_, index) => {
          const label = node.children[index] as HTMLElement | undefined;
          if (!label) return;
          const [x, y, near] = [places[index * 3]!, places[index * 3 + 1]!, places[index * 3 + 2]! / far];
          // Quem está mais perto da câmera é maior e passa na frente. Ninguém fica menor que o texto da página.
          label.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${Math.min(1 + (near - 1) * 0.34, 1.16).toFixed(3)})`;
          label.style.zIndex = String(Math.round(near * 100));
        });
      },
    };
    trackers.add(tracker);
    return () => void trackers.delete(tracker);
  }, [scene, points]);

  return (
    <div ref={layer} aria-hidden="true" className="spots">
      {children}
    </div>
  );
}
