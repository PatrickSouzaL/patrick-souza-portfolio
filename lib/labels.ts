/** Um nome preso a uma peça da cena: o centro dela, a que distância dele a placa começa e o tamanho da placa, em pixels. */
export interface Tag {
  x: number;
  y: number;
  gap: number;
  width: number;
  height: number;
  /** Quem escolhe o lugar primeiro: o maior. */
  rank: number;
}

export interface Frame {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Embaixo da peça, em cima dela, ou em lugar nenhum por enquanto. */
export type Side = "below" | "above" | null;

/** O respiro entre um nome e outro. */
const AIR = 2;

const boxOf = ({ x, y, gap, width, height }: Tag, side: "below" | "above"): Frame => {
  const top = side === "below" ? y + gap : y - gap - height;
  return { left: x - width / 2, right: x + width / 2, top, bottom: top + height };
};
const meet = (a: Frame, b: Frame) => a.left < b.right + AIR && b.left < a.right + AIR && a.top < b.bottom + AIR && b.top < a.bottom + AIR;
const holds = (frame: Frame, box: Frame) => box.left >= frame.left && box.right <= frame.right && box.top >= frame.top && box.bottom <= frame.bottom;

/**
 * O lugar de cada nome, para que nenhum fique por cima de outro nem saia da moldura. O lado em que ele já está vem
 * primeiro, então ninguém troca de lugar à toa; e quem não cabe de lado nenhum espera apagado até sobrar espaço.
 */
export function placeTags(tags: readonly Tag[], sides: readonly Side[], frame: Frame): Side[] {
  const taken: Frame[] = [];
  const chosen: Side[] = tags.map(() => null);
  const order = tags.map((_, index) => index).sort((a, b) => tags[b]!.rank - tags[a]!.rank);
  for (const index of order) {
    const first = sides[index] ?? "below";
    for (const side of [first, first === "below" ? "above" : "below"] as const) {
      const box = boxOf(tags[index]!, side);
      if (!holds(frame, box) || taken.some((other) => meet(box, other))) continue;
      taken.push(box);
      chosen[index] = side;
      break;
    }
  }
  return chosen;
}

/** Quantos nomes virar de uma vez, no máximo, à procura de lugar para todos. */
const TURNS = 3;

/**
 * O mesmo, para quando nada se mexe: experimenta virar alguns nomes para o outro lado, começando por um só, e fica com o
 * arranjo em que cabem mais. Em movimento isso faria nome trocar de lugar sem motivo.
 */
export function packTags(tags: readonly Tag[], sides: readonly Side[], frame: Frame): Side[] {
  let best = placeTags(tags, sides, frame);
  let shown = best.filter(Boolean).length;
  const all = tags.filter(({ x }) => !Number.isNaN(x)).length;
  const search = (now: readonly Side[], from: number, turns: number) => {
    for (let index = from; index < now.length && shown < all; index += 1) {
      const turned = now.map((side, place) => (place !== index ? side : side === "above" ? "below" : "above"));
      if (turns > 1) search(turned, index + 1, turns - 1);
      else {
        const placed = placeTags(tags, turned, frame);
        const count = placed.filter(Boolean).length;
        if (count > shown) [best, shown] = [placed, count];
      }
    }
  };
  for (let turns = 1; turns <= TURNS; turns += 1) search(sides, 0, turns);
  return best;
}
