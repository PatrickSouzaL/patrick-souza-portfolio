/** Posição de um nó, no espaço da formação. */
export type Spot = readonly [x: number, y: number, z: number];
type Link = readonly [number, number];

/** Molas: a que segura cada nó no lugar, a que puxa quem está ligado, e o atrito. Pouco atrito, para balançar ao soltar. */
const HOLD = 46;
const PULL = 26;
const DRAG = 6.4;
/** Abaixo desta velocidade, com todos em casa, a rede dorme. */
const STILLNESS = 0.02;

/** O caminho mais curto entre dois nós, com as duas pontas. Em empate vale a ordem das ligações. */
export function pathBetween(links: readonly Link[], from: number, to: number): number[] {
  const parent = new Map<number, number>([[from, from]]);
  const queue = [from];
  for (let node = queue.shift(); node !== undefined && node !== to; node = queue.shift()) {
    for (const [a, b] of links) {
      const next = a === node ? b : b === node ? a : -1;
      if (next < 0 || parent.has(next)) continue;
      parent.set(next, node);
      queue.push(next);
    }
  }
  if (!parent.has(to)) return [];
  const path = [to];
  while (path[0] !== from) path.unshift(parent.get(path[0]!)!);
  return path;
}

/** Uma rede de molas em três dimensões: arrastar um nó puxa os vizinhos, e soltar faz tudo voltar balançando. */
export class Network {
  readonly at: Float32Array;
  private readonly speed: Float32Array;
  private readonly links: readonly Link[];
  private home: readonly Spot[];
  held: { node: number; to: Spot } | null = null;

  constructor(home: readonly Spot[], links: readonly Link[]) {
    this.home = home;
    this.links = links;
    this.at = Float32Array.from(home.flat());
    this.speed = new Float32Array(this.at.length);
  }

  /** Novo lugar para todos. Eles vão até lá pelas mesmas molas. */
  move(home: readonly Spot[]) {
    this.home = home;
  }

  spot(node: number): Spot {
    return [this.at[node * 3]!, this.at[node * 3 + 1]!, this.at[node * 3 + 2]!];
  }

  /** Anda no tempo em passos curtos, para as molas não estourarem com quadro atrasado. Devolve se algo se mexeu. */
  step(seconds: number) {
    const steps = Math.max(Math.ceil(seconds / 0.012), 1);
    for (let i = 0; i < steps; i += 1) this.advance(seconds / steps);
    return this.held !== null || this.speed.some((value) => Math.abs(value) > STILLNESS) || this.away() > STILLNESS;
  }

  private away() {
    return this.home.reduce((most, spot, node) => Math.max(most, ...spot.map((value, axis) => Math.abs(value - this.at[node * 3 + axis]!))), 0);
  }

  private advance(dt: number) {
    const { at, speed, home, links, held } = this;
    const push = new Float32Array(at.length);
    for (let node = 0; node < home.length; node += 1) {
      for (let axis = 0; axis < 3; axis += 1) push[node * 3 + axis] = (home[node]![axis]! - at[node * 3 + axis]!) * HOLD - speed[node * 3 + axis]! * DRAG;
    }
    for (const [a, b] of links) {
      for (let axis = 0; axis < 3; axis += 1) {
        const rest = home[b]![axis]! - home[a]![axis]!;
        const force = (at[b * 3 + axis]! - at[a * 3 + axis]! - rest) * PULL;
        push[a * 3 + axis] = push[a * 3 + axis]! + force;
        push[b * 3 + axis] = push[b * 3 + axis]! - force;
      }
    }
    for (let at3 = 0; at3 < at.length; at3 += 1) {
      const node = Math.floor(at3 / 3);
      if (held?.node === node) {
        const to = held.to[at3 % 3]!;
        const next = at[at3]! + (to - at[at3]!) * (1 - Math.exp(-dt * 26));
        speed[at3] = (next - at[at3]!) / dt;
        at[at3] = next;
        continue;
      }
      speed[at3] = speed[at3]! + push[at3]! * dt;
      at[at3] = at[at3]! + speed[at3]! * dt;
    }
  }
}
