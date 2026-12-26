export interface Pins {
  count: number;
  /** x, z do centro. A grade tem passo 1. */
  cell: Float32Array;
  /** variação de altura e inclinação do topo. */
  seed: Float32Array;
  /** altura do relevo, de 0 a 1. */
  hill: Float32Array;
  /** presença do pino, de 0 na borda a 1 no miolo. */
  fade: Float32Array;
  width: number;
  depth: number;
}

export interface Field {
  /** Largura sobre profundidade: a tela em pé pede um campo mais fundo que largo. */
  aspect: number;
  /** De onde a câmera olha, para ordenar os pinos do mais perto para o mais longe. */
  eye: readonly [x: number, z: number];
  /** Lado de cada célula no mundo. Com menos pinos cada um é maior, e o campo ocupa o mesmo lugar. */
  cell: number;
  /** Aproxima as colinas quando o campo tem menos pinos. */
  grain: number;
}

export const fields = {
  wide: { aspect: 1.75, eye: [-52, 112], cell: 1, grain: 1 },
  phone: { aspect: 0.8, eye: [-24, 84], cell: Math.SQRT2, grain: 1.05 * Math.SQRT2 },
} as const satisfies Record<string, Field>;

/** Faixa da borda, em fração do raio, em que a malha se dissolve. */
const RIM = 0.42;
/** Recorte do ruído que põe o pico onde a composição pede. */
const TERRAIN = { x: 71.42, z: 106.29 };

/** Gerador determinístico: o relevo é sempre o mesmo, no pôster e na cena. */
function mulberry(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const fract = (value: number) => value - Math.floor(value);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (value: number) => {
  const t = Math.min(Math.max(value, 0), 1);
  return t * t * (3 - 2 * t);
};

function hash(x: number, y: number) {
  let px = fract(x * 123.34);
  let py = fract(y * 456.21);
  const shift = px * (px + 45.32) + py * (py + 45.32);
  px += shift;
  py += shift;
  return fract(px * py);
}

function noise(x: number, y: number) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = smooth(fract(x));
  const fy = smooth(fract(y));
  return mix(mix(hash(ix, iy), hash(ix + 1, iy), fx), mix(hash(ix, iy + 1), hash(ix + 1, iy + 1), fx), fy);
}

function hillAt(x: number, z: number) {
  const base = noise(x * 0.045 + TERRAIN.x, z * 0.045 + TERRAIN.z) * 0.68;
  const detail = noise(x * 0.12 + 2.1, z * 0.12 + 2.1) * 0.32;
  return (base + detail) ** 2.2;
}

/**
 * Uma malha contínua de pinos. O contorno é uma elipse, sem canto reto, e a borda se desfaz de forma irregular.
 * Os pinos saem ordenados do mais perto para o mais longe da câmera: a placa de vídeo descarta os que ficam
 * escondidos antes de pintá-los.
 */
export function layoutPins(count: number, { aspect, eye, grain }: Field): Pins {
  const b = Math.sqrt(count / (Math.PI * aspect));
  const a = b * aspect;
  const reach = { x: Math.ceil(a) + 2, z: Math.ceil(b) + 2 };

  const cells: Array<{ x: number; z: number; radius: number }> = [];
  for (let z = -reach.z; z <= reach.z; z += 1) {
    for (let x = -reach.x; x <= reach.x; x += 1) cells.push({ x, z, radius: Math.hypot(x / a, z / b) });
  }
  const kept = cells
    .sort((p, q) => p.radius - q.radius)
    .slice(0, count)
    .sort((p, q) => (p.x - eye[0]) ** 2 + (p.z - eye[1]) ** 2 - ((q.x - eye[0]) ** 2 + (q.z - eye[1]) ** 2));

  const pins: Pins = {
    count,
    cell: new Float32Array(count * 2),
    seed: new Float32Array(count * 3),
    hill: new Float32Array(count),
    fade: new Float32Array(count),
    width: a * 2,
    depth: b * 2,
  };
  const random = mulberry(20261224);
  kept.forEach(({ x, z, radius }, i) => {
    const ragged = radius + (noise(x * 0.11 + 7.3, z * 0.11 + 4.1) - 0.5) * 0.3;
    pins.cell.set([x, z], i * 2);
    pins.seed.set([random(), random() * 2 - 1, random() * 2 - 1], i * 3);
    pins.hill[i] = hillAt(x * grain, z * grain);
    // A borda exata sempre chega a zero, mesmo onde o ruído a empurra para fora.
    pins.fade[i] = Math.min(smooth((1 - ragged) / RIM), smooth((1 - radius) / 0.12));
  });
  return pins;
}
