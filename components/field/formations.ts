import { type Field, fields, layoutPins } from "./terrain";

/**
 * As formações do fundo. A matéria é sempre a mesma, um pino por teste automatizado: o que muda de uma seção para a
 * outra é o lugar de cada um. Aqui só há conta, sem navegador nem placa de vídeo; quem dá movimento é o shader, que lê
 * estes números.
 */
export const kinds = ["terrain", "strata", "dial", "gates", "platter", "cloud", "graph", "cable", "portrait"] as const;
export type Kind = (typeof kinds)[number];

/** Quantos números descrevem um pino em cada formação: dois pontos de textura de quatro canais. */
export const STRIDE = 8;
/** A cena larga tem um pino por teste. Com menos pinos, cada um fica maior, para o desenho pesar o mesmo na tela. */
const FULL = 10_784;

type Slot = readonly [number, number, number, number, number, number, number, number];
type Random = () => number;

/** Gerador determinístico: a mesma formação em toda visita, na cena e na imagem parada. */
export function mulberry(seed: number): Random {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Junta os pinos de uma formação e os ordena da esquerda para a direita. Como todas seguem a mesma ordem, na troca cada
 * pino vai para um lugar parecido com o que tinha: a passagem é um fluxo, e não uma explosão.
 */
class Layout {
  private readonly slots: Slot[] = [];
  private readonly keys: number[] = [];
  readonly random: Random;
  readonly count: number;

  constructor(count: number, seed: number) {
    this.count = count;
    this.random = mulberry(seed);
  }

  get left() {
    return this.count - this.slots.length;
  }

  /** `x` é a posição na largura da cena, de -1 a 1. */
  add(x: number, ...slot: Slot) {
    if (this.left <= 0) return;
    this.slots.push(slot);
    this.keys.push(x + (this.random() - 0.5) * 0.24);
  }

  pack() {
    const order = this.keys.map((_, index) => index).sort((a, b) => this.keys[a]! - this.keys[b]!);
    const data = new Float32Array(this.count * STRIDE);
    order.forEach((slot, index) => data.set(this.slots[slot]!, index * STRIDE));
    return data;
  }
}

/** Tamanho de cada pino para a quantidade que existe. */
const grainOf = (count: number) => Math.sqrt(FULL / count);

/* ---------- Relevo: abertura e contato ---------- */

/** x, z, altura, presença; variação da altura, inclinação do topo em x e z, e a ordem na largura. */
function terrain(count: number, field: Field) {
  const layout = new Layout(count, 1);
  const pins = layoutPins(count, field);
  for (let i = 0; i < count; i += 1) {
    const x = pins.cell[i * 2]!;
    const across = x / (pins.width / 2);
    layout.add(across, x, pins.cell[i * 2 + 1]!, pins.hill[i]!, pins.fade[i]!, pins.seed[i * 3]!, pins.seed[i * 3 + 1]!, pins.seed[i * 3 + 2]!, across);
  }
  return layout.pack();
}

/* ---------- Camadas: o índice de projetos ---------- */

const smooth = (value: number) => {
  const t = Math.min(Math.max(value, 0), 1);
  return t * t * (3 - 2 * t);
};

/** O desenho de cada lâmina, de 0 a 1: barras de uma nota, fichas em fila e pastas de um disco. */
const reliefs: ReadonlyArray<(u: number, v: number, bars: number) => number> = [
  (u, v, bars) => {
    const bar = Math.floor(u * bars);
    const tall = [0.9, 0.62, 0.62, 0.4, 0.36, 0.26, 0.26, 0.24][bar % 8]!;
    return (u * bars) % 1 < 0.72 && v > 1 - tall ? 0.35 + tall * 0.65 : 0.05;
  },
  (u, v) => ((u * 11) % 1 < 0.78 && (v * 5) % 1 < 0.62 ? 0.5 : 0.04),
  (u, v) => {
    const blocks = [
      [0, 0, 0.42, 1, 0.95],
      [0.42, 0, 0.72, 0.56, 0.6],
      [0.72, 0, 1, 0.56, 0.48],
      [0.42, 0.56, 0.64, 1, 0.36],
      [0.64, 0.56, 0.84, 1, 0.3],
      [0.84, 0.56, 1, 1, 0.2],
    ];
    const block = blocks.find(([left, top, right, bottom]) => u >= left! && u < right! && v >= top! && v < bottom!);
    if (!block) return 0.04;
    const edge = Math.min(u - block[0]!, block[2]! - u) < 0.008 || Math.min(v - block[1]!, block[3]! - v) < 0.016;
    return edge ? 0.03 : block[4]!;
  },
];

/** x, lâmina de -1 a 1, z, altura do desenho; largura, posição ao longo da lâmina, presença e qual projeto. */
function strata(count: number) {
  const layout = new Layout(count, 2);
  const grain = grainOf(count);
  const each = Math.floor(count / reliefs.length);
  const columns = Math.round(Math.sqrt(each * 2.1));
  const rows = Math.ceil(each / columns);
  const pitch = 1.56 * grain;
  // Uma barra precisa de três fileiras de pinos para se ler como barra, e uma delas é o vão até a próxima.
  const bars = Math.min(Math.round(columns / 3), 24);
  reliefs.forEach((relief, sheet) => {
    const share = sheet === reliefs.length - 1 ? layout.left : each;
    for (let i = 0; i < share; i += 1) {
      const u = ((i % columns) + 0.5) / columns;
      const v = (Math.floor(i / columns) + 0.5) / rows;
      const rim = Math.min(smooth(Math.min(u, 1 - u) * 9), smooth(Math.min(v, 1 - v) * 7));
      layout.add(u * 2 - 1, (u - 0.5) * columns * pitch, 1 - sheet, (v - 0.5) * rows * pitch, relief(u, v, bars), pitch * 0.8, u, 0.25 + rim * 0.75, sheet);
    }
  });
  return layout.pack();
}

/* ---------- Poeira ---------- */

/** O que sobra de cada formação fica solto em volta dela: dá profundidade e preenche as margens. */
const DUST = 9;

/* ---------- Mostrador: a nota do Trampo.app ---------- */

export const TICKS = 100;

/** Marca de 0 a 99, raio, fundo, tipo; medida no raio, na volta e no fundo, e a vez no fluxo. */
function dial(count: number) {
  const layout = new Layout(count, 3);
  const grain = grainOf(count);
  const radial = Math.max(Math.round(4 / Math.sqrt(grain)), 2);
  const deep = Math.floor((count * 0.79) / (TICKS * radial));
  for (let tick = 0; tick < TICKS; tick += 1) {
    const angle = (tick + 0.5) / TICKS;
    const x = Math.sin(angle * Math.PI * 2);
    for (let z = 0; z < deep; z += 1) {
      for (let r = 0; r < radial; r += 1) {
        layout.add(x, tick, 27 + ((r + 0.5) / radial) * 9, ((z + 0.5) / deep - 0.5) * 30, 0, 9 / radial - 0.35, 1.05, 30 / deep - 0.32, layout.random());
      }
    }
  }
  // Os fatos da vaga: entram pela frente do anel e somem dentro dele.
  while (layout.left > 0) {
    const turn = layout.random();
    layout.add(Math.sin(turn * Math.PI * 2) * 0.4, turn, layout.random(), layout.random(), 1, 0.62 * grain, 0.62 * grain, 0.62 * grain, layout.random());
  }
  return layout.pack();
}

/* ---------- Portões: as quatro camadas do LançaQi ---------- */

/** Onde fica cada camada no caminho, de uma ponta à outra. */
export const GATES = [-54, -18, 18, 54] as const;
/** De onde os lotes saem e onde somem. */
export const LANE = 96;
/** Cada despesa é um cubo de quatro por quatro por quatro. */
const EDGE = 4;

/** Posição no caminho, altura, faixa, tipo; o lugar do pino dentro do cubo, e o portão ou o lote de que ele faz parte. */
function gates(count: number) {
  const layout = new Layout(count, 4);
  const grain = grainOf(count);
  const [tall, wide] = [34, 58];
  const step = 1.04 * grain;
  const each = Math.floor((count * 0.36) / GATES.length);
  GATES.forEach((x, gate) => {
    const around = 2 * (tall + wide);
    const layers = Math.max(Math.round((each * step) / around), 1);
    for (let i = 0; i < each; i += 1) {
      const walk = ((Math.floor(i / layers) * step) % around) + (i % layers) * 0.02;
      const thick = ((i % layers) - (layers - 1) / 2) * step;
      const [y, z] =
        walk < wide
          ? [tall / 2, walk - wide / 2]
          : walk < wide + tall
            ? [tall / 2 - (walk - wide), wide / 2]
            : walk < wide * 2 + tall
              ? [-tall / 2, wide / 2 - (walk - wide - tall)]
              : [-tall / 2 + (walk - wide * 2 - tall), -wide / 2];
      layout.add(x / LANE, x + thick, y, z, 0, 0, 0, 0, gate);
    }
  });
  const cube = EDGE ** 3;
  const cubes = Math.floor((count * 0.56) / cube);
  const pitch = 1.32 * Math.sqrt(grain);
  for (let n = 0; n < cubes; n += 1) {
    const x = ((n + layout.random() * 0.6) / cubes) * 2 * LANE - LANE;
    const y = (Math.floor(layout.random() * 3) - 1) * 9.6;
    const z = (Math.floor(layout.random() * 5) - 2) * 10.4;
    for (let i = 0; i < cube; i += 1) {
      const place = [i % EDGE, Math.floor(i / EDGE) % EDGE, Math.floor(i / EDGE ** 2)].map((at) => (at - (EDGE - 1) / 2) * pitch);
      layout.add(x / LANE, x, y, z, 1, place[0]!, place[1]!, place[2]!, n);
    }
  }
  while (layout.left > 0) {
    const x = (layout.random() * 2 - 1) * LANE;
    layout.add(x / LANE, x, -24 + layout.random() * 2, (layout.random() * 2 - 1) * 40, DUST, 0, 0, 0, layout.random());
  }
  return layout.pack();
}

/* ---------- Prato: os setores do disco ---------- */

export const PLATTER = { inner: 12, outer: 47 } as const;

/** Raio, ângulo, altura do piso, tipo; medida na volta, altura, medida no raio, e a vez. */
function platter(count: number) {
  const layout = new Layout(count, 5);
  const { inner, outer } = PLATTER;
  const sectors = Math.floor(count * 0.84);
  const pitch = Math.sqrt((Math.PI * (outer ** 2 - inner ** 2)) / sectors);
  const tracks = Math.floor((outer - inner) / pitch);
  for (let track = 0; track < tracks; track += 1) {
    const radius = inner + (track + 0.5) * ((outer - inner) / tracks);
    const around = Math.round((2 * Math.PI * radius) / pitch);
    for (let i = 0; i < around && count - layout.left < sectors; i += 1) {
      const angle = (i / around) * Math.PI * 2;
      // Trilhas em zonas: umas cheias, outras quase vazias, como um disco em uso.
      const zone = 0.5 + 0.5 * Math.sin(track * 0.9 + Math.floor((angle / (Math.PI * 2)) * 9) * 1.7);
      const full = layout.random() < 0.25 + zone * 0.7;
      const rim = Math.min(smooth((track + 1) / 3), smooth((tracks - track) / 3));
      layout.add((Math.cos(angle) * radius) / outer, radius, angle, 0, 0, pitch * 0.8, (full ? 0.9 + zone * 2.6 + layout.random() * 0.8 : 0.28) * (0.4 + rim * 0.6), pitch * 0.8, layout.random());
    }
  }
  const hub = Math.floor(count * 0.05);
  for (let i = 0; i < hub; i += 1) {
    const radius = 8.4 * Math.sqrt((i + 0.5) / hub);
    const angle = i * 2.399963;
    layout.add((Math.cos(angle) * radius) / outer, radius, angle, 0, 0, pitch * 0.9, radius > 6.6 ? 5.4 : 3.6, pitch * 0.9, layout.random());
  }
  // Braço de leitura: nasce fora do prato e aponta para o miolo.
  const arm = Math.floor(count * 0.06);
  for (let i = 0; i < arm; i += 1) {
    const along = (i + 0.5) / arm;
    const wide = 5.2 * (1 - along * 0.82);
    layout.add(1, along, (layout.random() * 2 - 1) * wide, 5.6 + layout.random() * 1.4, 1, pitch * 0.7, pitch * 0.7, pitch * 0.7, along);
  }
  while (layout.left > 0) {
    const angle = layout.random() * Math.PI * 2;
    const radius = outer + 4 + layout.random() * 34;
    layout.add((Math.cos(angle) * radius) / (outer + 38), radius, angle, layout.random() * 14 - 4, DUST, 0.5, 0.5, 0.5, layout.random());
  }
  return layout.pack();
}

/* ---------- Nuvem: a rede de estudo na AWS ---------- */

/** De que parte da rede é cada pino. As zonas `a` e `b` têm números seguidos: é o que cai junto quando uma sai do ar. */
export const PART = { frame: 0, zoneA: 1, zoneB: 2, linkA: 3, linkB: 4, gateway: 5, internet: 6 } as const;

/**
 * Os planos da nuvem, de baixo para cima: a rede, o contorno das zonas, as sub-redes e as máquinas. `floors` diz abaixo de
 * que altura começa cada um e quanto ele se afasta quando a vista se abre. As ligações sobem aos poucos, do portão, que
 * não sai do lugar, até as máquinas.
 */
const floors = [
  [-5.7, -7],
  [-5, -2.5],
  [-4, 1],
] as const;
const machines = { lift: 7.5, from: 33, to: 16 };

export function cloudPlane(y: number, z: number) {
  const floor = floors.find(([under]) => y < under);
  return floor ? floor[1] : machines.lift * smooth((machines.from - z) / (machines.from - machines.to));
}

/** A mesma conta, escrita para o shader. */
export const cloudPlaneShader = (y: string, z: string) =>
  `(${floors.map(([under, lift]) => `${y} < ${under.toFixed(2)} ? ${lift.toFixed(2)} : `).join("")}${machines.lift.toFixed(2)} * (1.0 - smoothstep(${machines.to.toFixed(2)}, ${machines.from.toFixed(2)}, ${z})))`;

/** x, y, z, parte; tamanho, lugar ao longo da ligação, atraso da ligação, e a vez. */
function cloud(count: number) {
  const layout = new Layout(count, 6);
  const grain = grainOf(count);
  const span = 70;
  const put = (x: number, y: number, z: number, part: number, size: number, along = -1, late = 0) =>
    layout.add(x / span, x, y, z, part, size, along, late, layout.random());
  const line = (from: readonly number[], to: readonly number[], pins: number, part: number, size: number, late = -1) => {
    for (let i = 0; i < pins; i += 1) {
      const t = (i + 0.5) / pins;
      const at = from.map((value, axis) => value + (to[axis]! - value) * t);
      put(at[0]!, at[1]!, at[2]!, part, size, late < 0 ? -1 : t, late);
    }
  };
  const some = (share: number) => Math.max(Math.round(count * share), 1);
  const outline = (x: number, y: number, z: number, w: number, d: number, pins: number, part: number, size: number) => {
    const corners = [[x - w, y, z - d], [x + w, y, z - d], [x + w, y, z + d], [x - w, y, z + d]];
    corners.forEach((corner, i) => line(corner, corners[(i + 1) % 4]!, Math.round((pins * (i % 2 ? d : w)) / (2 * (w + d))), part, size));
  };

  outline(0, -6, 0, 62, 34, some(0.07), PART.frame, 0.62 * grain);
  for (const [zone, x, link] of [[PART.zoneA, -29, PART.linkA], [PART.zoneB, 29, PART.linkB]] as const) {
    outline(x, -5.4, 0, 25, 28, some(0.05), zone, 0.62 * grain);
    // Duas sub-redes: a pública na frente, mais baixa, e a privada atrás, com o banco.
    for (const [z, d, pins] of [[13.5, 9.5, 0.052], [-12, 11.5, 0.062]] as const) {
      const total = some(pins);
      const w = 21;
      const columns = Math.round(Math.sqrt((total * w) / d));
      const rows = Math.ceil(total / columns);
      for (let i = 0; i < total; i += 1) {
        put(x + (((i % columns) + 0.5) / columns - 0.5) * 2 * w, -4.8, z + ((Math.floor(i / columns) + 0.5) / rows - 0.5) * 2 * d, zone, 1.02 * grain);
      }
    }
    // Máquinas em torre: três na rede pública, duas na privada, e o banco.
    const towers = [[x - 13, 13.5, 3, 8], [x, 13.5, 3, 10], [x + 13, 13.5, 3, 8], [x - 11, -10, 3, 12], [x + 3, -10, 3, 12], [x + 15, -13, 4, 7]] as const;
    const size = 1.32 * Math.sqrt(grain);
    for (const [cx, cz, side, high] of towers) {
      const across = Math.max(Math.round(side / Math.sqrt(grain)), 2);
      const levels = Math.max(Math.round(high / Math.sqrt(grain)), 3);
      for (let i = 0; i < across * across * levels; i += 1) {
        const [ix, iz, iy] = [i % across, Math.floor(i / across) % across, Math.floor(i / across ** 2)];
        put(cx + (ix - (across - 1) / 2) * size, -3.6 + iy * size, cz + (iz - (across - 1) / 2) * size, zone, size * 0.82);
      }
    }
    // Do portão de entrada às máquinas, e delas ao banco.
    const door = [0, -3, 34];
    [[x - 13, 13.5], [x, 13.5], [x + 13, 13.5]].forEach(([cx, cz], i) => line(door, [cx!, 1, cz!], some(0.0135), link, 0.66 * grain, i * 0.21));
    [[x - 13, x - 11], [x, x + 3], [x + 13, x + 3]].forEach(([a, b], i) => line([a!, 3, 13.5], [b!, 5, -10], some(0.0095), link, 0.62 * grain, 0.4 + i * 0.17));
    line([x - 11, 6, -10], [x + 15, 3, -13], some(0.01), link, 0.62 * grain, 0.8);
  }
  const gateway = some(0.03);
  for (let i = 0; i < gateway; i += 1) {
    const angle = i * 2.399963;
    const y = 1 - (2 * (i + 0.5)) / gateway;
    const ring = Math.sqrt(1 - y * y);
    put(Math.cos(angle) * ring * 5, -1 + y * 5, 36 + Math.sin(angle) * ring * 5, PART.gateway, 0.9 * Math.sqrt(grain));
  }
  // A internet em volta: pontos que chegam de longe e convergem no portão.
  while (layout.left > 0) {
    const angle = (layout.random() - 0.5) * 2.5;
    const far = 26 + layout.random() * 70;
    put(Math.sin(angle) * far, -2 + layout.random() * 26, 38 + Math.cos(angle) * far * 0.72, PART.internet, (0.3 + layout.random() * 0.36) * Math.sqrt(grain), layout.random(), layout.random());
  }
  return layout.pack();
}

/* ---------- Grafo: a stack ---------- */

/** Um lugar para cada tecnologia, na ordem de `content/stack.ts`. O meio é de quem mais se liga aos outros. */
export const HUBS = [
  [-46, 14, -6],
  [-18, 20, 8],
  [-30, -14, 10],
  [0, 0, 0],
  [20, -21, 12],
  [27, 13, 4],
  [8, -9, -22],
  [50, 19, -10],
  [46, -11, 6],
  [2, 27, -14],
] as const;

/** x, y, z, tecnologia (ou a ligação); tamanho, lugar ao longo da ligação ou -1, a outra ponta, e a vez. */
function graph(count: number, links: ReadonlyArray<readonly [number, number]>) {
  const layout = new Layout(count, 7);
  const grain = grainOf(count);
  const span = 62;
  const degree = HUBS.map((_, hub) => links.filter((link) => link.includes(hub)).length);
  HUBS.forEach(([x, y, z], hub) => {
    const pins = Math.round(count * (0.032 + degree[hub]! * 0.0065));
    const radius = 3.6 + degree[hub]! * 0.66;
    for (let i = 0; i < pins; i += 1) {
      const up = 1 - (2 * (i + 0.5)) / pins;
      const ring = Math.sqrt(1 - up * up);
      const angle = i * 2.399963;
      const shell = i % 3 === 0 ? 0.55 : 1;
      layout.add(x / span, x + Math.cos(angle) * ring * radius * shell, y + up * radius * shell, z + Math.sin(angle) * ring * radius * shell, hub, 0.72 * Math.sqrt(grain), -1, hub, layout.random());
    }
  });
  links.forEach(([a, b]) => {
    const [from, to] = [HUBS[a]!, HUBS[b]!];
    const pins = Math.round(count * 0.0165);
    for (let i = 0; i < pins; i += 1) {
      const t = (i + 0.5) / pins;
      const sag = Math.sin(t * Math.PI) * 2.4;
      const at = from.map((value, axis) => value + (to[axis]! - value) * t);
      layout.add(at[0]! / span, at[0]!, at[1]! - sag, at[2]!, a, 0.46 * Math.sqrt(grain), t, b, layout.random());
    }
  });
  while (layout.left > 0) {
    const [x, y, z] = [(layout.random() * 2 - 1) * 96, (layout.random() * 2 - 1) * 52, -34 - layout.random() * 50];
    layout.add(x / 96, x, y, z, -1, (0.3 + layout.random() * 0.5) * Math.sqrt(grain), -1, -1, layout.random());
  }
  return layout.pack();
}

/* ---------- Cabo: a trajetória ---------- */

export const STRANDS = 6;
/**
 * O cabo é sem fim: os pinos cobrem `tile` e, quando a câmera anda, os que ficaram para trás passam para a frente. A
 * cada `gap` há um nó, e é na mesma distância que a página põe os marcos. O CSS repete estes números em `.trail`.
 */
export const TRAIL = { gap: 62, tile: 248, view: 3.2 } as const;

/** Lugar no trecho de 0 a 1, volta, raio, tipo; tamanho, comprimento, qual fio, e a vez. */
function cable(count: number) {
  const layout = new Layout(count, 8);
  const grain = grainOf(count);
  const pins = Math.floor(count * 0.9);
  const each = Math.floor(pins / STRANDS);
  for (let strand = 0; strand < STRANDS; strand += 1) {
    for (let i = 0; i < each; i += 1) {
      const along = (i + 0.5) / each;
      // Cada fio é uma mangueira fina: os pinos dão voltas nela enquanto ela dá voltas no cabo.
      layout.add(along * 2 - 1, along, strand / STRANDS, (i * 2.399963) % (Math.PI * 2), 0, 0.66 * Math.sqrt(grain), 1.7 * Math.sqrt(grain), strand, layout.random());
    }
  }
  while (layout.left > 0) {
    const along = layout.random();
    layout.add(along * 2 - 1, along, layout.random(), 9 + layout.random() * 26, DUST, 0.5, 0.5, 0, layout.random());
  }
  return layout.pack();
}

/* ---------- Retrato: a foto feita de pinos ---------- */

/** Metade da largura do retrato, no mundo. A proporção é a da foto, 4 por 5. */
export const PORTRAIT = 40;
const RATIO = 4 / 5;

/** Quantas colunas e fileiras de pinos cabem na foto. */
export function portraitGrid(count: number) {
  const columns = Math.floor(Math.sqrt(count * RATIO));
  return { columns, rows: Math.floor(count / columns) };
}

/** x, y, claridade, presença; lado do pino, lugar de cima para baixo, de 0 a 1, e a vez. */
function portrait(count: number, light: Float32Array | null) {
  const layout = new Layout(count, 9);
  const { columns, rows } = portraitGrid(count);
  const cell = (PORTRAIT * 2) / columns;
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const [across, down] = [(column + 0.5) / columns, (row + 0.5) / rows];
      // Na beirada os pinos somem: solto da moldura, o retrato não termina em linha reta.
      const edge = Math.min(across, 1 - across, down * 1.2, (1 - down) * 1.2);
      const x = (across * 2 - 1) * PORTRAIT;
      layout.add(across * 2 - 1, x, ((1 - down * 2) * PORTRAIT) / RATIO, light?.[row * columns + column] ?? 0.4, smooth(edge / 0.09), cell, down, layout.random(), layout.random());
    }
  }
  while (layout.left > 0) layout.add(0, 0, 0, 0, 0, cell, 0, 0, 0);
  return layout.pack();
}

/** Calcula uma formação. Cada uma leva poucos milissegundos, então elas nascem uma de cada vez, com a página ociosa. */
export function buildFormation(kind: Kind, count: number, tall: boolean, links: ReadonlyArray<readonly [number, number]>, light: Float32Array | null) {
  switch (kind) {
    case "terrain":
      return terrain(count, tall ? fields.phone : fields.wide);
    case "strata":
      return strata(count);
    case "dial":
      return dial(count);
    case "gates":
      return gates(count);
    case "platter":
      return platter(count);
    case "cloud":
      return cloud(count);
    case "graph":
      return graph(count, links);
    case "cable":
      return cable(count);
    case "portrait":
      return portrait(count, light);
  }
}
