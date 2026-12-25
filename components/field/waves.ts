/** Passos por segundo da simulação: fixos, para a onda andar igual em tela de 60 e de 144 quadros. */
const RATE = 200;
const STEP = 1 / RATE;
/** Um quadro atrasado não vira um salto: a simulação anda no máximo isto de uma vez. */
const MAX_STEPS = 8;
/** Rigidez da superfície. Acima de 0,5 a conta explode. */
const TENSION = 0.21;
const PULL = 0.0016;
const DAMPING = 0.9945;
/** Altura de onda que aprova um pino, e em quanto tempo ele volta a esperar. */
const THRESHOLD = 0.12;
const HOLD_SECONDS = 5.5;

/**
 * A superfície em que os pinos se apoiam: uma malha com a equação da onda. Um toque empurra para baixo, a ondulação se
 * espalha, cruza com as outras e morre na borda. Por onde ela passa, a célula acende, como um teste que passou.
 */
export class Waves {
  readonly columns: number;
  readonly rows: number;
  /** Altura e luz de cada célula, lado a lado: é o que vai para a placa de vídeo. */
  readonly data: Float32Array<ArrayBuffer>;
  /** Presença da malha em cada célula. Fora dela a onda é absorvida, e não rebate em parede. */
  private readonly fade: Float32Array;
  private readonly height: Float32Array;
  private readonly speed: Float32Array;
  private readonly hold: Float32Array;
  private debt = 0;
  /** Nada se mexe e nada brilha: não há o que simular nem enviar. */
  calm = true;

  constructor(columns: number, rows: number, fade: Float32Array) {
    const cells = columns * rows;
    this.columns = columns;
    this.rows = rows;
    this.fade = fade;
    this.data = new Float32Array(cells * 2);
    this.height = new Float32Array(cells);
    this.speed = new Float32Array(cells);
    this.hold = new Float32Array(cells);
  }

  /** Empurra a superfície em volta de um ponto, em células a partir do canto. */
  push(x: number, z: number, radius: number, force: number) {
    const reach = Math.ceil(radius * 2);
    const [cx, cz] = [Math.round(x), Math.round(z)];
    for (let row = Math.max(cz - reach, 1); row <= Math.min(cz + reach, this.rows - 2); row += 1) {
      for (let column = Math.max(cx - reach, 1); column <= Math.min(cx + reach, this.columns - 2); column += 1) {
        const near = ((column - x) ** 2 + (row - z) ** 2) / (radius * radius);
        if (near < 4) this.speed[row * this.columns + column]! -= force * Math.exp(-near * 1.4);
      }
    }
    this.calm = false;
  }

  /** Uma frente reta que sai de uma ponta e atravessa o campo, como uma suíte de testes rodando do começo ao fim. */
  sweep(force: number) {
    const start = Math.round(this.columns * 0.04);
    for (let row = 1; row < this.rows - 1; row += 1) {
      for (let column = start; column < start + 5; column += 1) this.speed[row * this.columns + column]! += force;
    }
    this.calm = false;
  }

  /** Acende tudo o que existe no campo e o sacode a partir do meio. */
  fill() {
    this.hold.fill(1);
    this.push(this.columns / 2, this.rows / 2, 7, 0.8);
  }

  advance(seconds: number) {
    if (this.calm) return false;
    this.debt = Math.min(this.debt + seconds, MAX_STEPS * STEP);
    let steps = 0;
    while (this.debt >= STEP) {
      this.debt -= STEP;
      this.step();
      steps += 1;
    }
    if (steps > 0) this.settle(seconds);
    return true;
  }

  private step() {
    const { height, speed, columns, rows } = this;
    for (let row = 1; row < rows - 1; row += 1) {
      const line = row * columns;
      for (let at = line + 1; at < line + columns - 1; at += 1) {
        const here = height[at]!;
        const bend = height[at - 1]! + height[at + 1]! + height[at - columns]! + height[at + columns]! - 4 * here;
        speed[at] = (speed[at]! + TENSION * bend - PULL * here) * DAMPING;
      }
    }
    for (let at = columns; at < height.length - columns; at += 1) height[at]! += speed[at]!;
  }

  /** Apaga a borda, acende por onde a onda passou e diz se ainda há o que mostrar. */
  private settle(seconds: number) {
    const { height, speed, hold, fade, data } = this;
    const cool = seconds / HOLD_SECONDS;
    let peak = 0;
    for (let at = 0; at < height.length; at += 1) {
      const edge = 0.86 + 0.14 * Math.min(fade[at]! * 3, 1);
      height[at]! *= edge;
      speed[at]! *= edge;
      const level = Math.abs(height[at]!);
      let light = hold[at]!;
      if (level > THRESHOLD) light = Math.min(light + (level - THRESHOLD) * 26 * seconds + seconds * 2.4, 1);
      else if (light > 0) light = Math.max(light - cool, 0);
      hold[at] = light;
      data[at * 2] = height[at]!;
      data[at * 2 + 1] = light;
      const energy = Math.max(level, light * 0.2, Math.abs(speed[at]!) * 4);
      if (energy > peak) peak = energy;
    }
    if (peak > 0.0015) return;
    this.still();
  }

  /** Volta ao repouso na hora. */
  still() {
    this.height.fill(0);
    this.speed.fill(0);
    this.hold.fill(0);
    this.data.fill(0);
    this.debt = 0;
    this.calm = true;
  }
}
