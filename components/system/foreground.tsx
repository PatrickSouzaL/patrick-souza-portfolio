import type { CSSProperties } from "react";

/** Quanto sai para fora da tela, em fração do próprio tamanho, o tamanho em pixels, a velocidade da rolagem, onde começa, de 0 a 1, e se está aceso. */
type Pin = readonly [at: number, size: number, speed: number, start: number, lit?: true];

const sides: Record<"left" | "right", readonly Pin[]> = {
  left: [
    [-0.5, 119, 1.7, 0.12],
    [-0.06, 50, 1.35, 0.44, true],
    [-0.52, 185, 2.2, 0.76],
  ],
  right: [
    [-0.5, 146, 1.95, 0.3],
    [-0.08, 58, 1.45, 0.62, true],
    [-0.42, 88, 1.6, 0.97],
  ],
};

/**
 * O plano mais perto da câmera: pinos fora de foco que passam mais depressa que a página. Vivem rente às duas bordas da
 * tela, na margem, onde não há texto. A trajetória, que usa a tela inteira, fica acima dele.
 */
export function Foreground() {
  return (
    <div aria-hidden="true" className="foreground">
      {(["left", "right"] as const).flatMap((side) =>
        sides[side].map(([at, size, speed, start, lit]) => (
          <i
            key={`${side}-${start}`}
            data-side={side}
            data-speed={speed}
            data-start={start}
            data-lit={lit}
            className="foreground-pin"
            style={{ "--at": at, "--size": `${size}px` } as CSSProperties}
          />
        )),
      )}
    </div>
  );
}
