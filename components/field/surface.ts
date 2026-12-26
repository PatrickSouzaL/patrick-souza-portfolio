/** Quanto uma célula persegue o alvo por segundo. Sobe macia e, sem a mão por perto, em meio segundo quase nada resta. */
const RISE = 18;
const FALL = 7;
/** O toque é um anel que se abre e some: quanto ele dura, em segundos, e a largura dele, em células. */
const RING = { seconds: 0.4, width: 2.6 };
/** Abaixo disto ninguém vê diferença: a superfície zera e deixa de ser calculada. */
const REST = 0.006;

/**
 * A superfície em que os pinos se apoiam. Ela só reage onde a mão está: cada célula persegue um alvo que depende da
 * distância até o ponteiro e da força dele, sem empurrar a vizinha. Nada se espalha, nada passa do ponto, e a célula que
 * a mão deixou volta ao repouso sozinha, em menos de um segundo.
 */
export class Surface {
  readonly columns: number;
  readonly rows: number;
  /** Quanto cada célula está erguida e acesa, de 0 a 1: é o que vai para a placa de vídeo. */
  readonly data: Float32Array<ArrayBuffer>;
  /** Nada se mexe e nada brilha: não há o que calcular nem enviar. */
  calm = true;
  /** Até onde a mão alcança, em células. Fora disto nenhum pino reage. */
  private readonly reach: number;
  private readonly hand = { x: 0, z: 0, power: 0 };
  private readonly ring = { x: 0, z: 0, age: RING.seconds as number };

  constructor(columns: number, rows: number, reach: number) {
    this.columns = columns;
    this.rows = rows;
    this.reach = reach;
    this.data = new Float32Array(columns * rows);
  }

  /** A mão passa: onde está, em células a partir do canto, e com que força, até 1. Força zero é ninguém. */
  follow(x: number, z: number, power: number) {
    Object.assign(this.hand, { x, z, power: Math.min(Math.max(power, 0), 1) });
    if (power > REST) this.calm = false;
  }

  /** Um toque: um anel curto em volta do ponto. */
  tap(x: number, z: number) {
    Object.assign(this.ring, { x, z, age: 0 });
    this.calm = false;
  }

  /** Anda no tempo. Devolve se há o que enviar à placa de vídeo. */
  advance(seconds: number) {
    if (this.calm) return false;
    const { data, columns, rows, reach, hand, ring } = this;
    const [rise, fall] = [RISE, FALL].map((rate) => 1 - Math.exp(-seconds * rate)) as [number, number];
    ring.age += seconds;
    const left = Math.max(1 - ring.age / RING.seconds, 0);
    const radius = reach * (1 - left * left);
    let peak = Math.max(left, hand.power);
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const near = 1 - ((column - hand.x) ** 2 + (row - hand.z) ** 2) / (reach * reach);
        let target = near > 0 ? near * near * hand.power : 0;
        if (left > 0) {
          const off = (Math.hypot(column - ring.x, row - ring.z) - radius) / RING.width;
          if (Math.abs(off) < 1) target = Math.max(target, (1 - off * off) ** 2 * left);
        }
        const at = row * columns + column;
        const level = data[at]!;
        const next = level + (target - level) * (target > level ? rise : fall);
        data[at] = next;
        if (next > peak) peak = next;
      }
    }
    if (peak < REST) {
      data.fill(0);
      this.calm = true;
    }
    return true;
  }
}
