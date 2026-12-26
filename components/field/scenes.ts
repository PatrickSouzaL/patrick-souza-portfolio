import { type Kind, PLATTER, PORTRAIT, TRAIL } from "./formations";
import { fields } from "./terrain";

export type Vec3 = readonly [x: number, y: number, z: number];

/** Enquadramento de uma formação em um instante. */
export interface Shot {
  eye: Vec3;
  target: Vec3;
  /** Abertura da lente, em graus. */
  fov: number;
  /** Distâncias em que a formação começa e termina de sumir no fundo. */
  fog: readonly [near: number, far: number];
  /** Deslocamento e escala da formação no mundo. */
  shift: readonly [x: number, y: number, z: number, scale: number];
  /** Centro da luz de fundo na tela, raio e força. */
  glow: readonly [x: number, y: number, radius: number, strength: number];
  /** Luz sobre os pinos. */
  key: number;
}

/** A moldura que a página reservou para a formação: centro de -1 a 1, e medidas em fração da tela. */
export interface Anchor {
  x: number;
  y: number;
  /** O menor dos dois lados, em fração da altura da tela. */
  size: number;
  width: number;
  /** Só em moldura solta, que sobe com a página: quanto ela ainda segura a formação, de 0 a 1. */
  hold?: number;
}

/** Onde a leitura está em uma seção. Tudo de 0 a 1. */
export interface View {
  /** Quanto da seção já passou pelo meio da tela. */
  at: number;
  /** Quanto a peça principal da seção já tomou a tela. */
  open: number;
  /** Quanto da peça principal já foi lido. */
  read: number;
  anchor?: Anchor | null;
}

export interface Scene {
  kind: Kind;
  /** Temperatura do verde da seção, em sRGB. */
  tint: Vec3;
  /** Quanto a câmera acompanha o ponteiro. */
  sway: number;
  /** Quanto ela dá a volta, em graus, com o aparelho todo inclinado. Só tem quem mostra outro lado da figura com isso. */
  turn?: number;
  /** Quanto o cume fica aceso em repouso. Só o relevo tem cume. */
  crest?: number;
  /** Raio da formação no mundo. Só tem quem se encaixa em uma moldura da página. */
  radius?: number;
  /** No lugar do raio, para quem se alinha pela largura: metade dela, no mundo, vista pela câmera. */
  reach?: number;
  /** A mesma medida na tela em pé, quando a formação se arruma de outro jeito ali. */
  tallReach?: number;
  shot: (view: View, tall: boolean) => Shot;
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (value: number) => value * value * (3 - 2 * value);
const clamp = (value: number) => Math.min(Math.max(value, 0), 1);
/** A câmera em volta de um ponto do chão: ângulo em graus a partir da frente, distância e altura. */
const around = (angle: number, away: number, height: number): Vec3 => [Math.sin((angle * Math.PI) / 180) * away, height, Math.cos((angle * Math.PI) / 180) * away];
/** Com a página no topo, a leitura da abertura já está em 30% dela: a volta da câmera começa daí. */
const START = 0.3;

const EMERALD: Vec3 = [0, 0.898, 0.6];
const WARM: Vec3 = [0.23, 0.9, 0.5];
const COOL: Vec3 = [0.1, 0.84, 0.7];
const TEAL: Vec3 = [0.16, 0.82, 0.76];

/** O lado da célula do relevo na tela em pé. */
const { cell: CELL } = fields.phone;

/** Quanto a câmera do LançaQi gira para ver os portões de frente e de lado ao mesmo tempo. */
const ALONG = (25 * Math.PI) / 180;
/** Com a peça na tela, os portões se afastam: cada um precisa caber sobre a coluna da camada dele. */
export const SPREAD = 1.5;

/** As cenas da página, na ordem em que a rolagem passa por elas. */
export const scenes = {
  opening: {
    kind: "terrain",
    tint: EMERALD,
    sway: 0.28,
    crest: 1,
    // A rolagem leva a câmera em volta do cume: ela se aproxima, dá a volta pela frente e sai do outro lado, mais alta.
    shot: ({ at }, tall) => {
      const t = clamp((at - START) / (1 - START));
      return tall
        ? {
            eye: around(mix(-11, 17, t), mix(82, 68, t), mix(40, 58, t)),
            target: [mix(3, 0, t), mix(13.5, 4, t), 0],
            fov: 40,
            fog: [96, 172],
            shift: [0, 0, 0, CELL],
            glow: [0.62, 0.52, 0.42, 0.045],
            key: 1.15,
          }
        : {
            eye: around(mix(-23, 27, smooth(t)), mix(104, 80, t), mix(46, 66, t)),
            target: [mix(-1, 4, t), mix(14, 5, t), mix(-1, -4, t)],
            fov: 36,
            fog: [112, 214],
            shift: [0, 0, 0, 1],
            glow: [0.6, 0.5, 0.5, 0.05],
            key: 1.2,
          };
    },
  },
  projects: {
    kind: "strata",
    tint: EMERALD,
    sway: 0.6,
    shot: ({ at: t }, tall) => ({
      eye: tall ? [-34, 66, 118] : [mix(-62, -44, t), mix(58, 50, t), 116],
      target: [0, mix(-4, 2, t), 0],
      fov: tall ? 52 : 38,
      fog: [130, 230],
      shift: [tall ? 0 : 6, 0, 0, tall ? 0.8 : 1],
      glow: [0.7, 0.5, 0.5, 0.05],
      key: 1.15,
    }),
  },
  trampo: {
    kind: "dial",
    tint: WARM,
    sway: 0.8,
    radius: 41,
    shot: (view, tall) => {
      // Na capa da seção o anel fica à direita, de lado; com a demonstração na tela ele abre e a envolve.
      const open = smooth(view.open);
      return {
        eye: tall ? [mix(30, 10, open), 14, 128] : [mix(-46, -8, open), mix(16, 5, open), mix(108, 118, open)],
        target: tall ? [0, 0, 0] : [mix(-14, 0, open), 0, 0],
        fov: tall ? 46 : 42,
        fog: [120, 220],
        shift: tall ? [0, mix(6, 0, open), 0, 0.72] : [mix(24, 0, open), 0, 0, mix(0.92, 1.32, open)],
        glow: [mix(0.72, 0.5, open), 0.5, 0.5, 0.075],
        key: 1.2,
      };
    },
  },
  lancaqi: {
    kind: "gates",
    tint: COOL,
    sway: 0.65,
    // Do centro do primeiro portão ao do último, com a câmera girada de `ALONG`.
    reach: 54 * SPREAD * Math.cos(ALONG),
    shot: ({ at: t, open: shown }, tall) => {
      // Em pé, a câmera olha pelo corredor: os quatro portões aparecem um dentro do outro.
      if (tall) {
        return {
          eye: [mix(-132, -112, t), mix(34, 20, t), mix(52, 64, t)],
          target: [0, -2, 0],
          fov: 48,
          fog: [130, 236],
          shift: [0, 0, 0, 1],
          glow: [0.65, 0.52, 0.52, 0.07],
          key: 1.2,
        };
      }
      // Com a peça na tela, a lente fecha e os quatro ficam em fila, cada um sobre a coluna da camada dele.
      const open = smooth(shown);
      const away = 280;
      return {
        eye: [mix(mix(-86, -28, t), -away * Math.sin(ALONG), open), mix(mix(34, 24, t), 46, open), mix(mix(98, 112, t), away * Math.cos(ALONG), open)],
        target: [mix(mix(-10, 12, t), 0, open), mix(-2, 0, open), 0],
        fov: mix(40, 22, open),
        fog: [mix(130, away + 10, open), mix(236, away + 150, open)],
        shift: [0, 0, 0, 1],
        glow: [mix(0.65, 0.5, open), 0.52, mix(0.52, 0.7, open), 0.07],
        key: 1.2,
      };
    },
  },
  disk: {
    kind: "platter",
    tint: TEAL,
    sway: 0.6,
    reach: PLATTER.outer * 1.12,
    shot: ({ at: t, open: shown }, tall) => {
      // Na capa o prato toma a direita da tela; com o mapa aberto ele vira o instrumento ao lado dos contadores.
      const open = smooth(shown);
      return {
        eye: tall ? [0, 84, 74] : [mix(mix(-24, 4, t), -10, open), mix(mix(58, 76, t), 84, open), mix(mix(84, 66, t), 96, open)],
        target: tall ? [0, 0, 4] : [mix(mix(-6, 0, t), 0, open), 0, mix(2, 0, open)],
        fov: tall ? 54 : 42,
        fog: [mix(110, 150, open), mix(196, 240, open)],
        shift: tall ? [0, 0, 0, 0.8] : [mix(22, 4, t), -4, 0, 1],
        glow: [0.66, 0.5, 0.5, 0.065],
        key: 1.15,
      };
    },
  },
  aws: {
    kind: "cloud",
    tint: TEAL,
    sway: 0.7,
    turn: 14,
    reach: 66,
    tallReach: 69,
    shot: ({ at: t, open: shown, read }, tall) => {
      // Na capa a nuvem fica ao fundo dos selos; com o diagrama aberto a câmera sobe e olha as duas zonas de frente. Em pé
      // ela ainda passa de um lado ao outro com a rolagem: é o que faz as torres saírem umas de trás das outras.
      const open = smooth(shown);
      return {
        eye: tall ? around(mix(-16, mix(-24, 12, read), open), mix(121, 113, open), mix(74, 84, open)) : [mix(mix(-64, -36, t), -34, open), mix(mix(58, 66, t), 74, open), mix(mix(104, 98, t), 112, open)],
        target: tall ? [0, -4, 4] : [mix(mix(-8, 0, t), 0, open), -4, 6],
        fov: tall ? 52 : 40,
        fog: [mix(128, 170, open), mix(232, 280, open)],
        shift: tall ? [0, 6, 0, 0.62] : [mix(16, 0, t), 0, 0, 1],
        glow: [0.6, 0.55, 0.55, 0.07],
        key: mix(1.2, 1.35, open),
      };
    },
  },
  stack: {
    kind: "graph",
    tint: EMERALD,
    sway: 0.9,
    turn: 34,
    reach: 60,
    tallReach: 38,
    // Em pé quem gira o grafo é a rolagem: ele entra de um lado, fica de frente no meio da tela e sai do outro.
    shot: ({ at: t, read }, tall) => ({
      eye: around(tall ? mix(-44, 44, read) : 0, tall ? 128 : 116, mix(10, -6, t)),
      target: [0, 0, 0],
      fov: tall ? 50 : 42,
      fog: [116, 212],
      shift: tall ? [0, 0, 0, 0.62] : [mix(12, 0, t), 0, 0, 1.12],
      glow: [0.55, 0.5, 0.55, 0.06],
      key: 1.1,
    }),
  },
  portrait: {
    kind: "portrait",
    tint: WARM,
    sway: 0.9,
    reach: PORTRAIT,
    shot: (_, tall) => ({
      eye: [0, 0, 150],
      target: [0, 0, 0],
      fov: 38,
      fog: [170, 300],
      shift: tall ? [0, 0, 0, 0.42] : [-46, 0, 0, 0.9],
      glow: [tall ? 0.5 : 0.24, 0.55, 0.5, 0.07],
      key: 1.1,
    }),
  },
  about: {
    kind: "cable",
    tint: WARM,
    // Os marcos da página ficam sobre os nós do cabo: a câmera quase não pode se mexer com o ponteiro.
    sway: 0.15,
    reach: (TRAIL.gap * TRAIL.view) / 2,
    shot: () => ({
      eye: [0, 0, 110],
      target: [0, 0, 0],
      fov: 40,
      fog: [112, 186],
      shift: [0, 0, 0, 1],
      glow: [0.5, 0.5, 0.6, 0.06],
      key: 1.2,
    }),
  },
  contact: {
    kind: "terrain",
    tint: EMERALD,
    sway: 0.28,
    turn: 14,
    // Aqui os cartões ficam por cima do cume: ele quase se apaga.
    crest: 0.4,
    shot: ({ at: t }, tall) =>
      tall
        ? {
            eye: [-22, mix(66, 40, t), 88],
            target: [2, mix(6, 22, t), 0],
            fov: 42,
            fog: [100, 180],
            shift: [0, 0, 0, CELL],
            glow: [0.5, 0.4, 0.5, 0.035],
            key: 0.95,
          }
        : {
            eye: [mix(-24, -8, t), mix(74, 30, t), mix(104, 106, t)],
            target: [mix(4, 2, t), mix(2, 21, t), 0],
            fov: 36,
            fog: [112, 218],
            shift: [0, 0, 0, 1],
            glow: [0.55, 0.45, 0.55, 0.04],
            key: 1,
          },
  },
} as const satisfies Record<string, Scene>;

export type SceneName = keyof typeof scenes;
