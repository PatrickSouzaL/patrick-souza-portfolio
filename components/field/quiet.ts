/** Um bloco de leitura na tela, em pixels, e quanto o fundo se apaga atrás dele. */
export interface QuietBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
  strength: number;
}

/** Um anel da cena que a página põe ao lado do texto: nele o fundo fica inteiro, e só o miolo, onde está o número, se apaga. */
export interface LiveRing {
  x: number;
  y: number;
  radius: number;
  /** Quanto o anel já está no lugar, de 0 a 1. */
  strength: number;
}

export const QUIET = { columns: 72, rows: 44 } as const;
/** Distância em que o fundo volta ao brilho inteiro, em fração da altura da tela. */
const SOFT = 0.085;
/** Onde o anel começa e termina, em fração do raio, e a distância em que a máscara volta, em pixels. */
const RING = { inner: 0.68, outer: 1.05, soft: 12 } as const;

/**
 * Máscara de leitura: uma imagem pequena da tela em que cada bloco de texto é uma mancha. O fundo é apagado conforme
 * ela, então a cena pode ser intensa nas margens e nos vazios sem nunca disputar com uma palavra.
 */
export function paintQuiet(target: Uint8Array, boxes: readonly QuietBox[], width: number, height: number, ring: LiveRing | null = null) {
  target.fill(0);
  const { columns, rows } = QUIET;
  const reach = Math.max(height * SOFT, 40);
  const [cellX, cellY] = [width / columns, height / rows];
  for (const { left, top, right, bottom, strength } of boxes) {
    if (right <= left || bottom < -reach || top > height + reach) continue;
    const first = Math.max(Math.floor((left - reach) / cellX), 0);
    const last = Math.min(Math.ceil((right + reach) / cellX), columns - 1);
    const start = Math.max(Math.floor((top - reach) / cellY), 0);
    const end = Math.min(Math.ceil((bottom + reach) / cellY), rows - 1);
    for (let row = start; row <= end; row += 1) {
      const y = (row + 0.5) * cellY;
      const away = Math.max(top - y, y - bottom, 0);
      for (let column = first; column <= last; column += 1) {
        const x = (column + 0.5) * cellX;
        const aside = Math.max(left - x, x - right, 0);
        const near = 1 - Math.min(Math.hypot(aside, away) / reach, 1);
        const value = near * near * (3 - 2 * near) * strength * 255;
        // As linhas da tela vão de cima para baixo, e as da textura, de baixo para cima.
        const at = (rows - 1 - row) * columns + column;
        if (value > target[at]!) target[at] = value;
      }
    }
  }
  if (!ring || ring.strength <= 0) return;
  const { x: middle, y: centre, radius, strength } = ring;
  for (let row = 0; row < rows; row += 1) {
    const down = (row + 0.5) * cellY - centre;
    if (Math.abs(down) > radius * RING.outer + RING.soft) continue;
    for (let column = 0; column < columns; column += 1) {
      const away = Math.hypot((column + 0.5) * cellX - middle, down);
      const off = Math.max(radius * RING.inner - away, away - radius * RING.outer, 0) / RING.soft;
      if (off < 1) target[(rows - 1 - row) * columns + column]! *= 1 - (1 - off) * strength;
    }
  }
}
