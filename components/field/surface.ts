/** Quanto uma célula persegue o alvo por segundo. Sobe macia e, sem a mão por perto, em meio segundo quase nada resta. */
const RISE = 18;
const FALL = 7;
/** O clique é um anel que se abre e some: quanto ele dura, em segundos, e a largura dele, em células. */
const RING = { seconds: 0.4, width: 2.6 };
/**
 * A onda da rolagem, em células: em quantas fileiras ela sobe na frente, quantas acende atrás, quanto as pontas da frente se
 * atrasam em relação ao meio, e quanto cada pino foge dela, para a borda não ser uma régua. Ela já anda no compasso do dedo:
 * a célula acende na hora (`rise`), senão a onda passaria antes de a luz chegar, e apaga logo depois dela (`fall`), senão a
 * malha inteira ficaria acesa atrás.
 */
const WAVE = { front: 3, tail: 9, curve: 6, ragged: 3, rise: 60, fall: 14 };
/** Abaixo disto ninguém vê diferença: a superfície zera e deixa de ser calculada. */
const REST = 0.006;

/**
 * A superfície em que os pinos se apoiam. Com o mouse ela só reage onde a mão está: cada célula persegue um alvo que
 * depende da distância até o ponteiro e da força dele, sem empurrar a vizinha. No toque quem a move é a rolagem: uma onda
 * atravessa o relevo no compasso da página, e volta com ela. Nada se espalha, nada passa do ponto, e a célula que a mão ou
 * a onda deixou volta ao repouso sozinha, em menos de um segundo.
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
  private readonly wave = { row: 0, way: 1, power: 0 };
  /** Quem move esta malha é a rolagem, e não a mão. */
  private rolled = false;
  /** Quanto a onda demora a mais para chegar a cada célula. */
  private readonly late: Float32Array;

  constructor(columns: number, rows: number, reach: number) {
    this.columns = columns;
    this.rows = rows;
    this.reach = reach;
    this.data = new Float32Array(columns * rows);
    const middle = (columns - 1) / 2;
    this.late = this.data.map((_, at) => {
      const dice = Math.sin(at * 12.9898) * 43758.5453;
      return ((at % columns) / middle - 1) ** 2 * WAVE.curve + (dice - Math.floor(dice)) * WAVE.ragged;
    });
  }

  /** A mão passa: onde está, em células a partir do canto, e com que força, até 1. Força zero é ninguém. */
  follow(x: number, z: number, power: number) {
    Object.assign(this.hand, { x, z, power: Math.min(Math.max(power, 0), 1) });
    if (power > REST) this.calm = false;
  }

  /**
   * A página rola: `run` é até onde a onda já foi, da fileira mais perto de quem olha (0) ao horizonte (1), `way` é o
   * sentido, 1 para longe e -1 de volta, e `power`, até 1, é a força dela. Parada, a força é zero, e ela se apaga.
   */
  sweep(run: number, way: number, power: number) {
    const reach = WAVE.front + WAVE.tail + WAVE.curve + WAVE.ragged;
    // Nas duas pontas do caminho ela já está inteira do lado de fora.
    const row = way > 0 ? this.rows + WAVE.front - run * (this.rows + reach) : this.rows - 1 + reach - WAVE.front - run * (this.rows + reach);
    Object.assign(this.wave, { row, way, power: Math.min(Math.max(power, 0), 1) });
    this.rolled = true;
    if (power > REST) this.calm = false;
  }

  /** Um clique: um anel curto em volta do ponto. */
  tap(x: number, z: number) {
    Object.assign(this.ring, { x, z, age: 0 });
    this.calm = false;
  }

  /** Anda no tempo. Devolve se há o que enviar à placa de vídeo. */
  advance(seconds: number) {
    if (this.calm) return false;
    const { data, columns, rows, reach, hand, ring, wave, late } = this;
    const [rise, fall, light] = [RISE, this.rolled ? WAVE.fall : FALL, WAVE.rise].map((rate) => 1 - Math.exp(-seconds * rate)) as [number, number, number];
    ring.age += seconds;
    const left = Math.max(1 - ring.age / RING.seconds, 0);
    const radius = reach * (1 - left * left);
    let peak = Math.max(left, hand.power, wave.power);
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const near = 1 - ((column - hand.x) ** 2 + (row - hand.z) ** 2) / (reach * reach);
        let target = near > 0 ? near * near * hand.power : 0;
        if (left > 0) {
          const off = (Math.hypot(column - ring.x, row - ring.z) - radius) / RING.width;
          if (Math.abs(off) < 1) target = Math.max(target, (1 - off * off) ** 2 * left);
        }
        const at = row * columns + column;
        let climb = rise;
        if (wave.power > REST) {
          const behind = (row - wave.row) * wave.way - late[at]!;
          // Sobe macia na frente e se segura atrás dela, antes de cair.
          const share = behind < 0 ? Math.max(1 + behind / WAVE.front, 0) ** 2 : 1 - (behind / WAVE.tail) ** 2;
          if (wave.power * share > target) [target, climb] = [wave.power * share, light];
        }
        const level = data[at]!;
        const next = level + (target - level) * (target > level ? climb : fall);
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
