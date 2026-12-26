/** Um degrau de qualidade do fundo no celular. */
export interface Pace {
  /** Que parte da resolução da tela de trás a cena ocupa, em cada lado. A última passada a estica para a tela inteira. */
  share: number;
  /** Bordas suavizadas, e o halo em volta do que brilha. */
  soft: boolean;
  halo: boolean;
  /** Teto de quadros do fundo por segundo. A rolagem da página não depende dele. */
  rate: number;
}

/**
 * Do melhor para o mais leve. Primeiro cai a resolução, que mal se nota com a página andando; só depois os quadros do
 * fundo caem para a metade, e por último saem a suavização e o halo.
 */
export const PACES: readonly Pace[] = [
  { share: 1, soft: true, halo: true, rate: 60 },
  { share: 0.84, soft: true, halo: true, rate: 60 },
  { share: 0.7, soft: true, halo: true, rate: 60 },
  { share: 0.7, soft: true, halo: true, rate: 30 },
  { share: 0.58, soft: false, halo: false, rate: 30 },
];

/** Quadros por segundo com a página parada, e depois de um tempo sem ninguém mexer, ou com a bateria no fim. */
export const REST_RATE = { idle: 30, saving: 15 } as const;

/** Quantos quadros em movimento dão um veredito, e a partir de quanto um quadro conta como atrasado, em quadros do fundo. */
const WINDOW = 45;
const LATE = 1.6;
/** O fundo não passa de 60 quadros por segundo: em uma tela mais rápida, entregar 60 não é atraso. */
const FASTEST = 1000 / 60;
/** Acima desta parte de quadros atrasados a janela é pesada; abaixo desta, folgada. No meio, nada muda. */
const HEAVY = 0.12;
const LIGHT = 0.03;
/** Janelas pesadas seguidas para descer, e folgadas seguidas para subir. Quem sobe e cai de novo espera o dobro. */
const DOWN = 2;
const UP = 5;
const MOST = 40;

/** O tempo de quadro da tela: o dos mais rápidos, porque é o que ela consegue quando ninguém atrapalha. */
const quickest = (gaps: readonly number[]) => Math.min(Math.max([...gaps].sort((a, b) => a - b)[Math.floor(gaps.length / 5)]!, 6), 34);

/**
 * Decide a qualidade do fundo no celular pela regularidade dos quadros. Só conta com a página andando, que é quando a pessoa
 * sente: parada, todo aparelho parece folgado. Desce rápido e sobe devagar, para não ficar indo e voltando.
 */
export class Pacer {
  level: number;
  /** Quanto dura um quadro da tela, em milissegundos. */
  refresh = 16.7;
  private readonly moving: number[] = [];
  private readonly resting: number[] = [];
  private heavy = 0;
  private light = 0;
  private patience = UP;
  private climbed = false;

  constructor(level = 0) {
    this.level = Math.min(Math.max(level, 0), PACES.length - 1);
  }

  get pace() {
    return PACES[this.level]!;
  }

  /** Um quadro da página se passou, `gap` milissegundos depois do anterior. Devolve se a qualidade mudou. */
  tell(gap: number, moving: boolean) {
    const gaps = moving ? this.moving : this.resting;
    gaps.push(gap);
    if (gaps.length < WINDOW) return false;
    const seen = gaps.splice(0);
    // Em economia de energia o aparelho corta os quadros da tela pela metade: isso é o normal dela, e não atraso.
    if (!moving) this.refresh = quickest(seen);
    else this.refresh = Math.min(this.refresh, quickest(seen));
    if (!moving) return false;
    const late = seen.filter((value) => value > Math.max(this.refresh, FASTEST) * LATE).length / seen.length;
    this.heavy = late > HEAVY ? this.heavy + 1 : 0;
    this.light = late < LIGHT ? this.light + 1 : 0;
    if (this.heavy >= DOWN && this.level < PACES.length - 1) {
      // Subiu e não aguentou: da próxima vez espera mais.
      if (this.climbed) this.patience = Math.min(this.patience * 2, MOST);
      return this.turn(1, false);
    }
    if (this.light >= this.patience && this.level > 0) return this.turn(-1, true);
    return false;
  }

  private turn(by: number, climbed: boolean) {
    this.level += by;
    this.heavy = this.light = 0;
    this.climbed = climbed;
    return true;
  }

  /**
   * Quanto esperar entre dois desenhos, em milissegundos, para não passar de `rate` por segundo: um número inteiro de quadros
   * da tela, menos meio, porque nenhum relógio é exato. É tempo, e não contagem: com a página atrasada, contar quadros
   * deixaria o fundo com a metade do ritmo, bem na hora em que ele precisa acompanhar a rolagem.
   */
  wait(rate: number) {
    return (Math.max(1, Math.round(1000 / rate / this.refresh - 0.01)) - 0.5) * this.refresh;
  }
}
