export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Treemap "squarified": cada retângulo tem área proporcional ao valor e fica o mais perto possível de um quadrado.
 * Os valores precisam somar a área e vir em ordem decrescente.
 */
export function squarify(values: readonly number[], area: Rect): Rect[] {
  const result: Rect[] = [];
  let rest = { ...area };
  let index = 0;
  while (index < values.length) {
    const side = Math.min(rest.w, rest.h);
    let sum = 0;
    let best = Infinity;
    let end = index;
    while (end < values.length) {
      const next = sum + (values[end] ?? 0);
      const worst = Math.max(
        ...values.slice(index, end + 1).map((value) => {
          const length = (value / next) * side;
          const thickness = next / side;
          return Math.max(length / thickness, thickness / length);
        }),
      );
      if (worst > best) break;
      best = worst;
      sum = next;
      end += 1;
    }
    const thickness = sum / side;
    const stacked = rest.w <= rest.h;
    let offset = 0;
    for (const value of values.slice(index, end)) {
      const length = value / thickness;
      result.push(
        stacked
          ? { x: rest.x + offset, y: rest.y, w: length, h: thickness }
          : { x: rest.x, y: rest.y + offset, w: thickness, h: length },
      );
      offset += length;
    }
    rest = stacked
      ? { x: rest.x, y: rest.y + thickness, w: rest.w, h: rest.h - thickness }
      : { x: rest.x + thickness, y: rest.y, w: rest.w - thickness, h: rest.h };
    index = end;
  }
  return result;
}
