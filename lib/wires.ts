export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Um trecho reto do fio. `back` diz que ele cresce do fim para o começo, e `step`, a ordem em que aparece. */
export interface Wire {
  x: number;
  y: number;
  length: number;
  vertical: boolean;
  back: boolean;
  step: number;
}

export interface Wiring {
  wires: Wire[];
  /** Onde o fio encosta em cada cartão ligado. */
  ports: ReadonlyArray<{ x: number; y: number; step: number }>;
}

/** Do ponto `from` ao ponto `to` na mesma linha ou coluna. */
function line(from: { x: number; y: number }, to: { x: number; y: number }, step: number): Wire {
  const vertical = from.x === to.x;
  const [a, b] = vertical ? [from.y, to.y] : [from.x, to.x];
  return { x: Math.min(from.x, to.x), y: Math.min(from.y, to.y), length: Math.abs(b - a), vertical, back: b < a, step };
}

/**
 * Liga um cartão aos relacionados sem passar por cima de nenhum texto: o fio só anda pelos vãos entre as linhas da
 * grade, e cruza uma linha inteira pelo vão entre dois cartões dela.
 */
export function gridWires(boxes: readonly Box[], source: number, targets: readonly number[]): Wiring {
  const home = boxes[source];
  if (!home) return { wires: [], ports: [] };
  const wires: Wire[] = [];
  const ports: Array<{ x: number; y: number; step: number }> = [];
  const tops = [...new Set(boxes.map((box) => box.y))].sort((a, b) => a - b);
  const row = (box: Box) => tops.indexOf(box.y);
  const inRow = (index: number) => boxes.filter((box) => box.y === tops[index]).sort((a, b) => a.x - b.x);
  const bottom = (index: number) => Math.max(...inRow(index).map((box) => box.y + box.h));
  const middle = (box: Box) => Math.round(box.x + box.w / 2);
  const gutter = (index: number) => Math.round((bottom(index) + tops[index + 1]!) / 2);
  const start = middle(home);
  const linked = targets.flatMap((index) => boxes[index] ?? []);

  /** Um tronco no vão, a partir de `from`, com um ramo até cada cartão de `ends`. */
  function branch(gap: number, from: number, ends: readonly Box[], turns: readonly number[], step: number) {
    const y = gutter(gap);
    const xs = [...ends.map(middle), ...turns];
    for (const end of [Math.min(from, ...xs), Math.max(from, ...xs)]) if (end !== from) wires.push(line({ x: from, y }, { x: end, y }, step));
    for (const box of ends) {
      const edge = row(box) > gap ? box.y : box.y + box.h;
      wires.push(line({ x: middle(box), y }, { x: middle(box), y: edge }, step + 1));
      ports.push({ x: middle(box), y: edge, step: step + 1 });
    }
  }

  for (const down of [true, false]) {
    const here = row(home);
    const gap = down ? here : here - 1;
    // Quem está na mesma linha é alcançado por baixo, ou por cima quando a linha é a última.
    const sameSide = here < tops.length - 1 ? down : !down;
    if (gap < 0 || gap >= tops.length - 1) continue;
    const near = linked.filter((box) => row(box) === (down ? here + 1 : here - 1) || (sameSide && row(box) === here));
    const far = linked.filter((box) => (down ? row(box) > here + 1 : row(box) < here - 1));
    if (near.length + far.length === 0) continue;
    const y = gutter(gap);
    wires.push(line({ x: start, y: down ? home.y + home.h : home.y }, { x: start, y }, 0));
    const crossing = far.length === 0 ? [] : [cross(inRow(down ? here + 1 : here - 1), start, far)];
    branch(gap, start, near, crossing, 1);
    for (const x of crossing) {
      const next = down ? gap + 1 : gap - 1;
      wires.push(line({ x, y }, { x, y: gutter(next) }, 2));
      branch(next, x, far, [], 3);
    }
  }
  return { wires, ports };

  /** O vão da linha do meio que dá o menor caminho até quem está do outro lado dela. */
  function cross(between: readonly Box[], from: number, ends: readonly Box[]) {
    const gaps = between.slice(1).map((box, index) => Math.round((between[index]!.x + between[index]!.w + box.x) / 2));
    const cost = (x: number) => Math.abs(from - x) + Math.max(...ends.map((box) => Math.abs(x - middle(box))));
    return gaps.reduce((best, x) => (cost(x) < cost(best) ? x : best), gaps[0] ?? from);
  }
}

/** Onde o fio corre na margem, contando do começo do texto, e a que altura ele entra em cada linha. Em pixels. */
export interface ListMargin {
  trunk: number;
  edge: number;
  middle: number;
}

/** No celular a lista tem uma coluna só: o fio desce pela margem esquerda e entra em cada linha ligada. */
export function listWires(boxes: readonly Box[], source: number, targets: readonly number[], { trunk, edge, middle }: ListMargin): Wiring {
  const home = boxes[source];
  const linked = targets.flatMap((index) => boxes[index] ?? []);
  if (!home || linked.length === 0) return { wires: [], ports: [] };
  const start = home.y + middle;
  const ends = linked.map((box) => box.y + middle);
  const reach = [Math.min(start, ...ends), Math.max(start, ...ends)].filter((end) => end !== start);
  return {
    wires: [
      line({ x: edge, y: start }, { x: trunk, y: start }, 0),
      ...reach.map((end) => line({ x: trunk, y: start }, { x: trunk, y: end }, 1)),
      ...ends.map((y) => line({ x: trunk, y }, { x: edge, y }, 2)),
    ],
    ports: ends.map((y) => ({ x: edge, y, step: 2 })),
  };
}
