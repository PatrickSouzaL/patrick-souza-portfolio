import type { CSSProperties, ReactNode } from "react";
import frames from "./frames.json";

export type FrameName = keyof typeof frames;

/** Onde um rótulo cai na imagem, em porcentagem dela. */
export function spotOf(name: FrameName, index: number) {
  const [x, y] = frames[name].spots[index] ?? [];
  return { "--x": `${x}%`, "--y": `${y}%` } as CSSProperties;
}

interface FrameStillProps {
  name: FrameName;
  /** O estado da cena, quando há uma foto para cada um. */
  state?: string;
  /** Os rótulos, posicionados com `spotOf`. */
  children?: ReactNode;
}

/**
 * O que o fundo vivo mostraria em uma moldura da página, fotografado por `npm run poster`: a mesma formação, encaixada
 * no mesmo tamanho. Aparece nos mesmos casos do `SceneStill`, e a versão parada fica completa como a outra.
 */
export function FrameStill({ name, state = "", children }: FrameStillProps) {
  const { width, height } = frames[name];
  return (
    <div aria-hidden="true" className="frame-still" style={{ aspectRatio: `${width} / ${height}` }}>
      <picture>
        <img src={`/assets/quadro-${name}${state}.webp`} alt="" width={width} height={height} decoding="async" loading="lazy" />
      </picture>
      {children}
    </div>
  );
}
