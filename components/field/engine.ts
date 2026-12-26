import { loadPicture } from "@/lib/gl";
import { stackEdges } from "@/lib/stack-edges";
import { buildFormation, cloudPlane, HUBS, type Kind, kinds, PORTRAIT, portraitGrid, STRIDE, TRAIL } from "./formations";
import { Pacer, PACES, REST_RATE } from "./pace";
import { type LiveRing, paintQuiet, QUIET, type QuietBox } from "./quiet";
import { type Scene, type SceneName, type Shot, scenes, type Vec3, type View, SPREAD } from "./scenes";
import { finalFragment, groundFragment, haloFragment, pinFragment, pinVertex, screenVertex } from "./shaders";
import { Surface } from "./surface";
import { fields } from "./terrain";

export interface FieldOptions {
  canvas: HTMLCanvasElement;
  pins: number;
  /** Tela em pé: muda o enquadramento e o contorno do relevo. */
  tall: boolean;
  touch: boolean;
  onLost: () => void;
}

/** O que a página diz ao fundo a cada quadro. */
export interface FieldState {
  /** Cenas entre as quais a rolagem está, e quanto da passagem já foi, de 0 a 1. */
  from: SceneName;
  to: SceneName;
  mix: number;
  /** Onde a leitura está em cada uma das duas. */
  views: readonly [from: View, to: View];
  /** Velocidade da rolagem, de -1 a 1. O sistema inteiro acelera e se inclina com ela. */
  rush: number;
  /** Blocos de leitura à vista. */
  quiet: readonly QuietBox[];
  /** Quanto a página já rolou, em pixels: a malha do fundo anda junto, mais devagar. */
  scroll?: number;
  /** A página está andando, ou acabou de acontecer algo. Só o toque pergunta: parado, o fundo do celular desenha menos. */
  busy?: boolean;
}

/** O que um quadro fez: `wait` ainda não tem com que desenhar, e `skip` deixou na tela o quadro anterior. */
export type Drawn = "wait" | "skip" | "drawn";

/** O que cada seção pode pedir ao fundo. O sistema é um só: a interação na página aparece também aqui. */
export interface FieldSignals {
  /** Nota da demonstração, de 0 a 1. */
  score: number;
  /** O pedaço da nota que está sendo apontado, de 0 a 1, e se ele tirou pontos. */
  arc: { from: number; to: number; loss: boolean } | null;
  /** Projeto em foco no índice, ou -1. */
  focus: number;
  /** O portão que um valor aprovado acabou de atravessar, de 0 a 3. */
  gate: number;
  /** O portão que recusou um valor. */
  refuse: number;
  /** Uma varredura completa do disco. */
  scan: undefined;
  /** Onde o braço de leitura está, de 0 a 1. */
  seek: number;
  /** Zona fora do ar: 0, 1, ou -1 quando as duas estão de pé. */
  zone: number;
  /** Tecnologias acesas no grafo, um bit para cada. */
  hot: number;
  /** Quanto cada nó do grafo saiu do lugar, e quanto ele aparece: `x, y, z, presença`, em fila. */
  nodes: Float32Array;
  /** Quanto a pessoa girou o grafo com a mão, em radianos, além do vaivém dele. */
  orbit: { yaw: number; pitch: number };
  /** A linha do tempo, em passos entre dois marcos: até onde o cabo está aceso, onde está a câmera, quantos marcos e a altura da onda. */
  trail: { front: number; centre: number; count: number; amp: number };
  /** Quanto a foto já cobriu os pinos do retrato, de 0 a 1. */
  reveal: number;
  /** A lente aberta na foto: lugar, de 0 a 1 a partir do canto de cima, e força. */
  lens: { x: number; y: number; power: number };
  /** Um anel curto se abre no cume. */
  pulse: undefined;
  /** Uma janela abriu por cima da página, de 0 a 1: o fundo recua e sai de foco. */
  veil: number;
}

export interface FieldEngine {
  frame: (now: number, state: FieldState) => Drawn;
  resize: () => void;
  /** O mouse na tela, em pixels. `press` é um clique. O dedo não chega aqui: no celular quem mexe na malha é a rolagem. */
  pointer: (x: number, y: number, press: boolean) => void;
  leave: () => void;
  /**
   * A rolagem do celular leva uma onda de testes pelo relevo: `run` é até onde ela já foi, de 0 a 1, e `speed` quantas
   * telas por segundo a página anda. O sinal da velocidade é o sentido.
   */
  sweep: (run: number, speed: number) => void;
  /** Quanto o aparelho está inclinado, de -1 a 1. Só mexe nas cenas que têm `turn`. */
  lean: (x: number, y: number) => void;
  signal: <Name extends keyof FieldSignals>(name: Name, value: FieldSignals[Name]) => void;
  /**
   * Onde pontos de uma formação aparecem na tela: `x`, `y` e quantos pixels mede ali uma unidade da formação, em fila. O
   * terceiro número diz quem está mais perto. Vale o último quadro.
   */
  project: (scene: SceneName, points: readonly Vec3[]) => Float32Array;
  /** A foto que os pinos do retrato copiam. */
  photo: (image: HTMLImageElement) => Promise<void>;
  /** Fração dos pinos do relevo que está acesa. */
  lit: () => number;
  /** Adianta uma parte do que o caminho da página vai pedir: uma formação ou um programa. Devolve se ainda falta. */
  prepare: (route: readonly SceneName[]) => boolean;
  /** Bateria no fim ou celular parado: metade dos quadros. */
  save: (on: boolean) => void;
  /** Como a cena está indo: tempo da placa de vídeo por quadro, em ms, e o degrau de qualidade em uso. */
  stats: () => { gpu: number; step: number; half: boolean; refresh: number };
  destroy: () => void;
}

interface Quality {
  dpr: number;
  samples: number;
  halo: boolean;
}

/** Do melhor para o mais leve. O fundo desce um degrau quando a placa de vídeo passa do tempo dela. */
const LADDER: readonly Quality[] = [
  { dpr: 1.5, samples: 4, halo: true },
  { dpr: 1.25, samples: 4, halo: true },
  { dpr: 1, samples: 4, halo: true },
  { dpr: 1, samples: 0, halo: true },
  { dpr: 0.8, samples: 0, halo: true },
  { dpr: 0.62, samples: 0, halo: false },
];
/** Pontos na tela com que a cena começa. Acima disso, um degrau a menos já na partida. */
const START_PIXELS = 2_300_000;
/** Quanto do quadro a placa de vídeo pode usar no fundo; o resto é da página. */
const BUDGET = 0.5;
/** Amostras por ponto nas bordas suavizadas do celular. */
const PLATES = 4;
/** Pinos por linha de textura. */
const ROW = 128;
const MAX_HEIGHT = 36;
/** Até onde a mão alcança no relevo, em células. Na tela em pé elas são maiores, e bastam menos. */
const REACH = { wide: 10, tall: 4 };
/** Velocidade do ponteiro em que a reação chega ao teto, em alturas de tela por segundo. */
const FULL_SPEED = 1.6;
/** O mesmo para a rolagem do celular, que leva a onda. */
const FULL_SCROLL = 0.8;
/** Pontos na tela com que o celular começa na resolução inteira dele. O tablet, que tem o dobro, já começa um degrau abaixo. */
const TOUCH_PIXELS = 1_300_000;
/** Luz a partir da qual um pino conta como aceso. */
const LIT = 0.12;
/** Lado de uma célula da malha que a lanterna revela, em pixels da página. */
const MESH = 48;

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: Vec3): Vec3 => {
  const length = Math.hypot(...a) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const blend = <T extends readonly number[]>(a: T, b: T, t: number) => a.map((value, index) => lerp(value, b[index]!, t)) as unknown as T;
const clamp = (value: number) => Math.min(Math.max(value, 0), 1);
const ease = (value: number) => value * value * (3 - 2 * value);

const linear = ([r, g, b]: Vec3): Vec3 => {
  const channel = (value: number) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return [channel(r), channel(g), channel(b)];
};

/** Um cubo com normais: o pino é ele, esticado. */
function cube() {
  const faces: ReadonlyArray<readonly [normal: Vec3, u: Vec3]> = [
    [[0, 1, 0], [1, 0, 0]],
    [[0, -1, 0], [-1, 0, 0]],
    [[0, 0, 1], [1, 0, 0]],
    [[0, 0, -1], [-1, 0, 0]],
    [[1, 0, 0], [0, 0, -1]],
    [[-1, 0, 0], [0, 0, 1]],
  ];
  const points: number[] = [];
  const normals: number[] = [];
  const index: number[] = [];
  faces.forEach(([normal, u], face) => {
    const v = cross(normal, u);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      points.push(...normal.map((value, axis) => (value + u[axis]! * a + v[axis]! * b) / 2));
      normals.push(...normal);
    }
    index.push(...[0, 1, 2, 0, 2, 3].map((corner) => face * 4 + corner));
  });
  return { points: new Float32Array(points), normals: new Float32Array(normals), index: new Uint8Array(index) };
}

/** Valor que persegue um alvo sem trancos, na mesma velocidade em qualquer tela. A descida pode ter outro ritmo. */
class Follow {
  value: number;
  target: number;
  private readonly rate: number;
  private readonly fall: number;
  constructor(target: number, rate: number, fall = rate) {
    this.value = target;
    this.target = target;
    this.rate = rate;
    this.fall = fall;
  }
  step(seconds: number) {
    this.value += (this.target - this.value) * (1 - Math.exp(-seconds * (this.target < this.value ? this.fall : this.rate)));
    return this.value;
  }
}

/**
 * O fundo vivo do site: uma cena só, atrás de tudo, do começo ao fim da página. Os pinos são os testes automatizados,
 * e a rolagem os reorganiza na figura de cada seção. WebGL2 puro: uma malha instanciada, um halo e uma máscara.
 */
export function createField({ canvas, pins: count, tall, touch, onLost }: FieldOptions): FieldEngine | null {
  const context = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: touch ? "default" : "high-performance",
    // Sem placa de vídeo, como em máquina virtual ou acesso remoto, quem desenharia é o processador, e a página inteira
    // sentiria. O navegador recusa a cena, e fica a imagem parada.
    failIfMajorPerformanceCaveat: true,
  });
  if (!context) return null;
  const gl = context;

  /* ---------- Programas ---------- */

  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const timer = gl.getExtension("EXT_disjoint_timer_query_webgl2") as { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null;

  interface Program {
    program: WebGLProgram;
    at: (name: string) => WebGLUniformLocation | null;
    /** Falso enquanto o driver compila. */
    ready: () => boolean;
  }

  function build(vertex: string, fragment: string): Program {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    const places = new Map<string, WebGLUniformLocation | null>();
    const at = (name: string) => {
      if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name));
      return places.get(name)!;
    };
    let done = false;
    /** Compilar leva centenas de milissegundos: onde dá, espera o driver sem travar a página. */
    const ready = () => {
      if (done) return true;
      if (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) return false;
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        if (process.env.NODE_ENV !== "production") {
          for (const shader of gl.getAttachedShaders(program) ?? []) console.error(gl.getShaderInfoLog(shader));
        }
        onLost();
        return false;
      }
      done = true;
      return true;
    };
    return { program, at, ready };
  }
  const programs = {
    ground: build(screenVertex, groundFragment),
    halo: build(screenVertex, haloFragment),
    final: build(screenVertex, finalFragment),
  };
  const passes = new Map<string, Program & { from: Kind; to: Kind }>();
  function passage(from: Kind, to: Kind) {
    const key = `${from}>${to}`;
    const known = passes.get(key);
    if (known) return known;
    const made = { ...build(pinVertex(from, to), pinFragment), from, to };
    passes.set(key, made);
    return made;
  }

  /** O programa da vez. Se ainda compila, um que já tenha a figura mais próxima do ponto em que a rolagem está. */
  function choose(from: Kind, to: Kind, mix: number) {
    const exact = passage(from, to);
    if (exact.ready()) return { pass: exact, mix };
    const wanted = mix > 0.5 ? to : from;
    for (const pass of passes.values()) {
      if (pass.from === wanted && pass.ready()) return { pass, mix: 0 };
      if (pass.to === wanted && pass.ready()) return { pass, mix: 1 };
    }
    return null;
  }

  /* ---------- Malha e texturas ---------- */

  const mesh = cube();
  const solid = gl.createVertexArray();
  const empty = gl.createVertexArray();
  gl.bindVertexArray(solid);
  for (const [location, data] of [[0, mesh.points], [1, mesh.normals]] as const) {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, 3, gl.FLOAT, false, 0, 0);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.index, gl.STATIC_DRAW);
  gl.bindVertexArray(null);

  const UNIT = { forms: 0, surface: 1, image: 2, near: 3, far: 4, quiet: 5 } as const;
  function bind(unit: keyof typeof UNIT, target: number, texture: WebGLTexture | null) {
    gl.activeTexture(gl.TEXTURE0 + UNIT[unit]);
    gl.bindTexture(target, texture);
  }
  function filter(target: number, mode: number) {
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, mode);
    gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, mode);
    gl.texParameteri(target, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(target, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  const lines = Math.ceil(count / ROW);
  const forms = gl.createTexture();
  bind("forms", gl.TEXTURE_2D_ARRAY, forms);
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA32F, ROW * 2, lines, kinds.length);
  filter(gl.TEXTURE_2D_ARRAY, gl.NEAREST);

  /** Na tela em pé a célula é maior, e o monte baixa na mesma medida: a encosta é a mesma, com menos pinos. */
  const rise = tall ? 1 / fields.phone.cell : 1;

  const built = new Set<Kind>();
  /** Claridade da foto em cada pino do retrato. */
  let light: Float32Array | null = null;
  let ground: { surface: Surface; half: { x: number; z: number }; heights: Float32Array; texture: WebGLTexture; summit: { x: number; z: number }; presence: Float32Array; present: number } | null = null;

  function ensure(kind: Kind) {
    if (built.has(kind)) return;
    built.add(kind);
    const data = buildFormation(kind, count, tall, stackEdges, light);
    const page = new Float32Array(ROW * lines * STRIDE);
    page.set(data);
    bind("forms", gl.TEXTURE_2D_ARRAY, forms);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, kinds.indexOf(kind), ROW * 2, lines, 1, gl.RGBA, gl.FLOAT, page);
    if (kind === "terrain") ground = plant(data);
  }

  /** Lê a foto na resolução dos pinos. O contraste é esticado para o rosto se destacar do fundo escuro. */
  async function sample(image: HTMLImageElement) {
    const { columns, rows } = portraitGrid(count);
    const small = await loadPicture(image.currentSrc, { resizeWidth: columns, resizeHeight: rows, resizeQuality: "high" });
    const paper = Object.assign(document.createElement("canvas"), { width: columns, height: rows });
    const pen = paper.getContext("2d", { willReadFrequently: true });
    if (!pen || gl.isContextLost()) return;
    pen.drawImage(small, 0, 0);
    small.close();
    const { data } = pen.getImageData(0, 0, columns, rows);
    light = Float32Array.from({ length: columns * rows }, (_, at) => {
      const [red, green, blue] = [data[at * 4]!, data[at * 4 + 1]!, data[at * 4 + 2]!];
      // A cor mais forte, e não a média: é ela que separa a pele e a camisa do fundo cinza da foto.
      const strong = (Math.max(red, green, blue) * 0.72 + ((red + green + blue) / 3) * 0.28) / 255;
      return clamp((strong - 0.22) / 0.6) ** 0.72;
    });
    if (built.delete("portrait")) ensure("portrait");
  }

  /** A malha em que os pinos do relevo se apoiam: uma célula por pino, mais a borda. */
  function plant(data: Float32Array) {
    let [wide, deep] = [0, 0];
    for (let i = 0; i < data.length; i += STRIDE) {
      wide = Math.max(wide, Math.abs(data[i]!));
      deep = Math.max(deep, Math.abs(data[i + 1]!));
    }
    const half = { x: wide + 2, z: deep + 2 };
    const [columns, rows] = [half.x * 2 + 1, half.z * 2 + 1];
    const presence = new Float32Array(columns * rows);
    const heights = new Float32Array(columns * rows);
    const summit = { x: 0, z: 0, hill: 0 };
    let present = 0;
    for (let i = 0; i < data.length; i += STRIDE) {
      const [x, z, hill, fade] = [data[i]!, data[i + 1]!, data[i + 2]!, data[i + 3]!];
      const at = (z + half.z) * columns + x + half.x;
      presence[at] = fade;
      heights[at] = (1 + hill * 25 * rise) * fade;
      if (fade > 0.2) present += 1;
      if (hill * fade > summit.hill) Object.assign(summit, { x, z, hill: hill * fade });
    }
    const texture = gl.createTexture();
    bind("surface", gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R32F, columns, rows);
    filter(gl.TEXTURE_2D, gl.NEAREST);
    return { surface: new Surface(columns, rows, tall ? REACH.tall : REACH.wide), half, heights, texture, summit, presence, present };
  }

  const quietPixels = new Uint8Array(QUIET.columns * QUIET.rows);
  const quietTexture = gl.createTexture();
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  bind("quiet", gl.TEXTURE_2D, quietTexture);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, QUIET.columns, QUIET.rows);
  filter(gl.TEXTURE_2D, gl.LINEAR);

  /* ---------- Quadros intermediários ---------- */

  interface Plate {
    frame: WebGLFramebuffer;
    texture: WebGLTexture;
    width: number;
    height: number;
  }
  let stage: { plate: Plate; soft: { frame: WebGLFramebuffer; buffers: WebGLRenderbuffer[] } | null; depth: WebGLRenderbuffer | null; near: [Plate, Plate]; far: [Plate, Plate] } | null = null;

  function plate(width: number, height: number): Plate {
    const texture = gl.createTexture();
    bind("image", gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, width, height);
    filter(gl.TEXTURE_2D, gl.LINEAR);
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    return { frame, texture, width, height };
  }
  function drop({ frame, texture }: Plate) {
    gl.deleteFramebuffer(frame);
    gl.deleteTexture(texture);
  }

  let step = 0;
  let quality = LADDER[0]!;
  /** No toque a qualidade muda sem refazer textura nenhuma: a cena ocupa uma parte da folha, e a última passada a estica. */
  let pacer = new Pacer();
  let [cssWidth, cssHeight] = [1, 1];
  let aspect = 1;

  function setStage() {
    if (stage) {
      [stage.plate, ...stage.near, ...stage.far].forEach(drop);
      if (stage.depth) gl.deleteRenderbuffer(stage.depth);
      stage.soft?.buffers.forEach((buffer) => gl.deleteRenderbuffer(buffer));
      if (stage.soft) gl.deleteFramebuffer(stage.soft.frame);
    }
    const dpr = Math.min(devicePixelRatio, quality.dpr);
    const width = Math.max(Math.round(cssWidth * dpr), 2);
    const height = Math.max(Math.round(cssHeight * dpr), 2);
    canvas.width = width;
    canvas.height = height;
    const main = plate(width, height);
    const samples = Math.min(touch ? PLATES : quality.samples, gl.getParameter(gl.MAX_SAMPLES) as number);
    let soft = null;
    let depth: WebGLRenderbuffer | null = null;
    if (samples > 0) {
      const frame = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      const buffers = ([[gl.COLOR_ATTACHMENT0, gl.RGBA8], [gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT24]] as const).map(([place, format]) => {
        const buffer = gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, buffer);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, width, height);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, place, gl.RENDERBUFFER, buffer);
        return buffer;
      });
      soft = { frame, buffers };
    }
    if (samples === 0 || touch) {
      depth = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, width, height);
      gl.bindFramebuffer(gl.FRAMEBUFFER, main.frame);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    }
    const pair = (share: number): [Plate, Plate] => {
      const size = [Math.max(Math.round(width / share), 2), Math.max(Math.round(height / share), 2)] as const;
      return [plate(...size), plate(...size)];
    };
    stage = { plate: main, soft, depth, near: pair(4), far: pair(11) };
  }

  /* ---------- Estado ---------- */

  let last = 0;
  let time = 0;
  let shown = 0;
  let scanning = 0;
  /** Deslocamento e escala com que cada formação foi desenhada no último quadro. */
  const placed: Partial<Record<Kind, Shot["shift"]>> = {};
  /** O clarão de cada portão depois que um valor passa. */
  const passed: [number, number, number, number] = [0, 0, 0, 0];
  let refused = { gate: -1, power: 0 };
  let hot = 0;
  let nodes: Float32Array = new Float32Array(HUBS.length * 4).map((_, at) => (at % 4 === 3 ? 1 : 0));
  let trail: FieldSignals["trail"] = { front: -1, centre: 0.9, count: 0, amp: 11.6 };
  let reveal = 0;
  let peep: FieldSignals["lens"] = { x: 0.5, y: 0.5, power: 0 };
  let orbit: FieldSignals["orbit"] = { yaw: 0, pitch: 0 };
  /** A onda que a rolagem do celular leva pelo relevo: até onde ela foi, o sentido e a força, que some logo que a página para. */
  const wave = { run: 0, way: 1, power: new Follow(0, 40, 7) };
  /** O aparelho na mão. Ele é seguido com inércia, para o tremor não chegar à cena. */
  const tilt = { x: new Follow(0, 7), y: new Follow(0, 7) };
  let quietKey = "";
  /** O tranco de um acontecimento, como uma zona caindo: a imagem ondula e as cores se separam por um instante. */
  let jolt = 0;
  /** A passagem no quadro anterior, para saber se ela está andando. Parada no meio, a imagem descansa. */
  const passing = { key: "", mix: 0 };
  const stir = new Follow(0, 7);
  const veil = new Follow(0, 7);
  /** O diagrama da nuvem se abre em planos, e mais ainda com o ponteiro na tela. */
  const spread = new Follow(0, 3);
  const flash = { score: 0 };
  const turning = { spin: 0, beam: 0, sheet: 0, flow: 0, facts: 0, traffic: 0, graph: 0, links: 0, cable: 0 };
  const score = new Follow(0.94, 5);
  const seek = new Follow(0.2, 3.4);
  const pointed = new Follow(0, 11);
  let arc = { from: 0, to: 0, loss: false };
  const down = new Follow(0, 2.1);
  const heat = new Follow(0, 7);
  const beam = new Follow(0.55, 3);
  const focus = [new Follow(0, 5), new Follow(0, 5), new Follow(0, 5)] as const;
  let zone = 1;

  const pointer = { x: 0, y: 0, lastX: 0, lastY: 0, on: false, press: false };
  const drift = { x: 0, y: 0 };
  const gaze = { x: 0, y: 0 };
  /** Onde a mão está no relevo, em células a partir do canto. Ela segue o ponteiro com inércia. */
  const hand = { x: 0, z: 0 };
  /** A força da mão: cresce com a velocidade do ponteiro, até o teto, e some logo que ele para. */
  const effort = new Follow(0, 12, 9);
  /** A lanterna do ponteiro. */
  const torch = { on: new Follow(0, 6), x: 0.5, y: 0.5 };

  /* ---------- Ritmo ---------- */

  let refresh = 16.7;
  const recent: number[] = [];
  let half = false;
  let thrift = false;
  let odd = false;
  /** No toque: quanto tempo se passou desde o último desenho, em segundos. */
  let owed = 0;
  let probe: { query: WebGLQuery; pending: boolean } | null = null;
  let sampled = 0;
  let strained = 0;
  let gpu = 0;

  /** Um degrau a menos quando a placa de vídeo passa do tempo dela. Em tela de 120 quadros, antes disso o fundo vai a 60. */
  function pace(gap: number) {
    recent.push(gap);
    if (recent.length < 90) return;
    const sorted = recent.splice(0).sort((a, b) => a - b);
    refresh = Math.max(sorted[Math.floor(sorted.length / 2)]!, 6);
    const drawn = half ? refresh * 2 : refresh;
    const lateFrames = sorted.filter((value) => value > refresh * 1.6).length;
    const heavy = timer && gpu > 0 ? gpu > drawn * BUDGET : lateFrames > sorted.length / 10;
    strained = heavy ? strained + 1 : 0;
    if (strained < 2) return;
    strained = 0;
    if (!half && refresh < 11) {
      half = true;
      return;
    }
    if (step >= LADDER.length - 1) return;
    step += 1;
    quality = LADDER[step]!;
    setStage();
  }

  /** A malha ainda se mexe: a onda está passando, ou se apagando. */
  const surfaceCalm = () => !ground || ground.surface.calm;

  /** Quantos quadros por segundo o fundo do celular merece agora. Atrás de uma janela já assentada, nenhum. */
  function rateNow(busy: boolean) {
    if (veil.target === 1 && veil.value > 0.985) return 0;
    return Math.min(pacer.pace.rate, busy ? 60 : thrift ? REST_RATE.saving : REST_RATE.idle);
  }

  function measure(draw: () => void) {
    if (!timer || touch) return draw();
    if (probe?.pending) {
      if (gl.getQueryParameter(probe.query, gl.QUERY_RESULT_AVAILABLE)) {
        if (!gl.getParameter(timer.GPU_DISJOINT_EXT)) {
          const taken = (gl.getQueryParameter(probe.query, gl.QUERY_RESULT) as number) / 1e6;
          gpu = gpu ? gpu * 0.7 + taken * 0.3 : taken;
        }
        probe.pending = false;
      }
      return draw();
    }
    sampled += 1;
    if (sampled % 12 !== 0) return draw();
    probe ??= { query: gl.createQuery(), pending: false };
    gl.beginQuery(timer.TIME_ELAPSED_EXT, probe.query);
    draw();
    gl.endQuery(timer.TIME_ELAPSED_EXT);
    probe.pending = true;
  }

  /* ---------- Câmera ---------- */

  const matrix = new Float32Array(16);
  let lens = { from: [0, 0, 0] as Vec3, front: [0, 0, -1] as Vec3, side: [1, 0, 0] as Vec3, up: [0, 1, 0] as Vec3, zoom: 1 };

  /** Gira um ponto em volta de um eixo que passa por outro. */
  const spun = (point: Vec3, pivot: Vec3, axis: Vec3, angle: number): Vec3 => {
    const away = sub(point, pivot);
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
    const [turned, along] = [cross(axis, away), dot(axis, away) * (1 - cos)];
    return away.map((value, i) => pivot[i]! + value * cos + turned[i]! * sin + axis[i]! * along) as unknown as Vec3;
  };

  /** O aparelho inclinado leva a câmera em volta da formação: vê-se a mesma figura de outro lado, sem ela sair do lugar. */
  function lean(shot: Shot, pivot: Vec3, turn: number): Shot {
    const [yaw, pitch] = [tilt.x.value * turn, tilt.y.value * turn * 0.6].map((angle) => (angle * Math.PI) / 180) as [number, number];
    if (Math.abs(yaw) + Math.abs(pitch) < 0.0005) return shot;
    const side = unit(cross(sub(shot.target, shot.eye), [0, 1, 0]));
    const move = (point: Vec3) => spun(spun(point, pivot, side, pitch), pivot, [0, 1, 0], yaw);
    return { ...shot, eye: move(shot.eye), target: move(shot.target) };
  }

  function aim(shot: Shot, sway: number, rush: number) {
    const front0 = unit(sub(shot.target, shot.eye));
    const side0 = unit(cross(front0, [0, 1, 0]));
    const up0 = cross(side0, front0);
    const reach = sway * 7;
    // Atrás de uma janela aberta, a câmera recua um passo.
    const back = 1 + veil.value * 0.12;
    const from = shot.eye.map((value, axis) => shot.target[axis]! + (value - shot.target[axis]!) * back + side0[axis]! * drift.x * reach + up0[axis]! * (drift.y * reach * 0.55 + rush * 1.6)) as unknown as Vec3;
    const front = unit(sub(shot.target, from));
    const side = unit(cross(front, [0, 1, 0]));
    const up = cross(side, front);
    const zoom = 1 / Math.tan((shot.fov * Math.PI) / 360);
    const [near, far] = [4, 460];
    const a = (far + near) / (near - far);
    const b = (2 * far * near) / (near - far);
    const px = zoom / aspect;
    const depth = dot(front, from);
    for (let i = 0; i < 3; i += 1) {
      matrix[i * 4] = px * side[i]!;
      matrix[i * 4 + 1] = zoom * up[i]!;
      matrix[i * 4 + 2] = -a * front[i]!;
      matrix[i * 4 + 3] = front[i]!;
    }
    matrix[12] = -px * dot(side, from);
    matrix[13] = -zoom * dot(up, from);
    matrix[14] = a * depth + b;
    matrix[15] = -depth;
    lens = { from, front, side, up, zoom };
  }

  /** Segue o raio do ponteiro até a primeira encosta. Apontar para o céu não toca em nada. */
  function touchGround() {
    if (!ground) return null;
    const { front, side, up, zoom } = lens;
    // A malha é contada em células, e na tela em pé cada uma é maior.
    const from = lens.from.map((value) => value / (placed.terrain?.[3] ?? 1)) as unknown as Vec3;
    const x = (pointer.x * aspect) / zoom;
    const y = pointer.y / zoom;
    const ray: Vec3 = [front[0] + side[0] * x + up[0] * y, front[1] + side[1] * x + up[1] * y, front[2] + side[2] * x + up[2] * y];
    if (ray[1] > -0.02) return null;
    const { half: middle, heights, presence, surface } = ground;
    const start = Math.max((MAX_HEIGHT - from[1]) / ray[1], 0);
    const end = -from[1] / ray[1];
    for (let i = 0; i <= 72; i += 1) {
      const t = start + ((end - start) * i) / 72;
      const point = { x: from[0] + ray[0] * t, z: from[2] + ray[2] * t };
      const column = Math.round(point.x) + middle.x;
      const row = Math.round(point.z) + middle.z;
      if (column < 0 || row < 0 || column >= surface.columns || row >= surface.rows) continue;
      const at = row * surface.columns + column;
      if (from[1] + ray[1] * t <= heights[at]!) return presence[at]! > 0.05 ? { x: point.x + middle.x, z: point.z + middle.z } : null;
    }
    return null;
  }

  /* ---------- Quadro ---------- */

  /** Só o que está em volta da mão reage, na medida da velocidade dela. Parada ou fora do relevo, ninguém se mexe. */
  function feel(seconds: number, terrain: number) {
    if (!ground) return;
    const { surface, texture } = ground;
    if (touch) surface.sweep(wave.run, wave.way, wave.power.value * terrain);
    const power = effort.value * terrain;
    // Em aparelho lento o clique começa e acaba entre dois quadros: ele ainda vale no quadro seguinte.
    const spot = terrain > 0.02 && (pointer.press || power > 0.01) ? touchGround() : null;
    if (spot) {
      // Da encosta de um morro para a de trás é um salto, e não um movimento: a mão reaparece lá.
      const far = surface.calm || Math.hypot(spot.x - hand.x, spot.z - hand.z) > 40;
      const pull = far ? 1 : 1 - Math.exp(-seconds * 24);
      hand.x += (spot.x - hand.x) * pull;
      hand.z += (spot.z - hand.z) * pull;
      if (pointer.press) surface.tap(spot.x, spot.z);
    }
    surface.follow(hand.x, hand.z, spot ? power : 0);
    pointer.press = false;
    if (surface.advance(seconds)) {
      bind("surface", gl.TEXTURE_2D, texture);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, surface.columns, surface.rows, gl.RED, gl.FLOAT, surface.data);
    }
  }

  function advance(seconds: number, rush: number) {
    // Rolar rápido acelera tudo o que corre no fundo.
    const slow = Math.min(seconds, touch ? 0.1 : 0.05);
    const flow = slow * (1 + Math.abs(rush) * 3.2);
    turning.spin -= flow * (0.1 + scanning * 0.5);
    turning.beam += flow * (0.7 + scanning * 4.2);
    turning.sheet += flow * 0.24;
    turning.flow += flow * 7.5;
    turning.facts += flow * (0.13 + flash.score * 0.5);
    turning.traffic += flow * (0.34 + down.value * 0.3);
    turning.graph += slow * 0.075;
    turning.links += flow * 0.42;
    turning.cable += flow * 0.4;
    scanning = Math.max(scanning - slow / 1.5, 0);
    flash.score = Math.max(flash.score - slow * 1.6, 0);
    refused.power = Math.max(refused.power - slow * 0.9, 0);
    jolt = Math.max(jolt - slow * 1.5, 0);
    passed.forEach((value, gate) => (passed[gate] = Math.max(value - slow * 1.1, 0)));
    spread.target = pointer.on || Math.abs(tilt.x.value) + Math.abs(tilt.y.value) > 0.02 ? 1 : 0.62;
    torch.on.target = pointer.on ? 1 : 0;
    torch.x = lerp(torch.x, (pointer.x + 1) / 2, 1 - Math.exp(-slow * 14));
    torch.y = lerp(torch.y, (pointer.y + 1) / 2, 1 - Math.exp(-slow * 14));
    [score, seek, pointed, down, heat, beam, veil, spread, wave.power, tilt.x, tilt.y, torch.on, ...focus].forEach((value) => value.step(slow));
  }

  /** O quanto a imagem ondula e separa as cores agora: de leve no meio de uma passagem que anda, e com força no tranco de um acontecimento. */
  function strain({ from, to, mix, rush }: FieldState, seconds: number) {
    const key = `${from}>${to}`;
    const pace = passing.key === key ? Math.abs(mix - passing.mix) / Math.max(seconds, 0.001) : 0;
    passing.key = key;
    passing.mix = mix;
    stir.target = clamp(pace * 1.1);
    stir.step(seconds);
    const peak = 4 * mix * (1 - mix);
    const shock = jolt * jolt;
    return { wave: peak * (0.12 + stir.value * 0.38) + shock * 0.5, split: peak * stir.value * 0.3 + shock * 0.9 + rush * rush * 0.08 };
  }

  /** O grafo de frente: um vaivém lento, mais o que a pessoa girou. No toque quem gira é a rolagem, e o vaivém é só um sopro. */
  const facing = () => ({ yaw: Math.sin(turning.graph) * (touch ? 0.16 : 0.55) + orbit.yaw, pitch: orbit.pitch });
  /** Quanto os planos da nuvem estão separados. */
  const planes = (state: { from: SceneName; views: FieldState["views"] }) => ease((state.from === "aws" ? state.views[0] : state.views[1]).open) * spread.value;
  /** Quanto o anel da nota está em uma moldura solta, como mostrador ao lado do texto. */
  const gaugeOf = ({ anchor, open }: View) => (anchor?.hold === undefined ? 0 : ease(open) * ease(anchor.hold));
  let opened = 0;

  function knobs(state: FieldState, at: Program["at"]) {
    const set = (kind: Kind, x: number, y = 0, z = 0, w = 0) => gl.uniform4f(at(`uKnob[${kinds.indexOf(kind)}]`), x, y, z, w);
    const view = (name: SceneName) => (state.from === name ? state.views[0] : state.views[1]);
    const [one, two]: readonly [Scene, Scene] = [scenes[state.from], scenes[state.to]];
    set("terrain", lerp(one.crest ?? two.crest ?? 0, two.crest ?? one.crest ?? 0, ease(state.mix)), rise, touch ? 0.34 : 0);
    set("strata", focus[0].value, focus[1].value, focus[2].value, turning.sheet);
    set("dial", score.value, turning.facts, flash.score, ease(view("trampo").open));
    gl.uniform1f(at("uGauge"), gaugeOf(view("trampo")));
    set("gates", turning.flow, tall ? 1 : lerp(1, SPREAD, ease(view("lancaqi").open)), refused.power, refused.gate);
    set("platter", turning.spin, turning.beam, seek.value, beam.value + Math.min(scanning, 1) * 0.6);
    set("cloud", down.value, zone, turning.traffic, (opened = planes(state)));
    const { yaw, pitch } = facing();
    set("graph", yaw, heat.value, turning.links, pitch);
    set("cable", turning.cable, ease(view("about").open));
    set("portrait", reveal, (peep.x * 2 - 1) * PORTRAIT, (1 - peep.y * 2) * PORTRAIT * 1.25, peep.power);
  }

  /** O enquadramento de uma cena. Com a peça na tela, a formação se encaixa na moldura que a página reservou para ela. */
  function dock(scene: Scene, view: View): Shot {
    const shot = scene.shot(view, tall);
    const share = ease(view.open) * ease(view.anchor?.hold ?? 1);
    if (!view.anchor || !(scene.radius || scene.reach) || share === 0) return shot;
    const { x, y, size, width } = view.anchor;
    const way = sub(shot.target, shot.eye);
    const front = unit(way);
    const side = unit(cross(front, [0, 1, 0]));
    const up = cross(side, front);
    // Metade da altura da tela, medida no mundo, à distância do alvo.
    const half = Math.sqrt(dot(way, way)) * Math.tan((shot.fov * Math.PI) / 360);
    const spot = (axis: 0 | 1 | 2) => shot.target[axis] + side[axis] * x * half * aspect + up[axis] * y * half;
    const [left, top, near, scale] = shot.shift;
    const fit = scene.reach ? (width * half * aspect) / ((tall && scene.tallReach) || scene.reach) : (size * half) / scene.radius!;
    return {
      ...shot,
      shift: [lerp(left, spot(0), share), lerp(top, spot(1), share), lerp(near, spot(2), share), lerp(scale, fit, share)],
    };
  }

  function render(state: FieldState, pin: Program, shift: number, seconds: number) {
    if (!stage) return;
    const [one, two]: readonly [Scene, Scene] = [scenes[state.from], scenes[state.to]];
    const pass = ease(state.mix);
    const [a, b] = [dock(one, state.views[0]), dock(two, state.views[1])];
    const shot: Shot = {
      eye: blend(a.eye, b.eye, pass),
      target: blend(a.target, b.target, pass),
      fov: lerp(a.fov, b.fov, pass),
      fog: blend(a.fog, b.fog, pass),
      shift: a.shift,
      glow: blend(a.glow, b.glow, pass),
      key: lerp(a.key, b.key, pass),
    };
    placed[one.kind] = a.shift;
    placed[two.kind] = b.shift;
    const tint = blend(one.tint, two.tint, pass);
    const [ax, ay, az] = a.shift;
    const [bx, by, bz] = b.shift;
    aim(lean(shot, blend<Vec3>([ax, ay, az], [bx, by, bz], pass), lerp(one.turn ?? 0, two.turn ?? 0, pass)), lerp(one.sway, two.sway, pass), state.rush);
    const terrain = (one.kind === "terrain" ? 1 - pass : 0) + (two.kind === "terrain" ? pass : 0);
    feel(seconds, terrain);

    const { plate: main } = stage;
    const { share, halo, soft: smooth } = touch ? pacer.pace : { share: 1, halo: quality.halo, soft: true };
    const soft = smooth ? stage.soft : null;
    // A parte da folha em que a cena é desenhada: no computador, a folha inteira.
    const [width, height] = [Math.round(main.width * share), Math.round(main.height * share)];
    const light = (at: (name: string) => WebGLUniformLocation | null, wide = width, high = height) => {
      gl.uniform2f(at("uSize"), wide, high);
      gl.uniform3f(at("uTint"), ...tint);
      gl.uniform4f(at("uGlow"), ...shot.glow);
    };
    /** Onde a cena está na folha, e até onde ela pode ser lida sem pegar o que sobrou de um quadro maior. */
    const fit = (at: (name: string) => WebGLUniformLocation | null, whole: boolean) => {
      const [x, y] = whole ? [1, 1] : [width / main.width, height / main.height];
      gl.uniform4f(at("uFit"), x, y, x - 0.5 / main.width, y - 0.5 / main.height);
    };

    gl.bindFramebuffer(gl.FRAMEBUFFER, soft ? soft.frame : main.frame);
    gl.viewport(0, 0, width, height);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    // A placa de celular desenha em quadros pequenos: limpar tudo a dispensa de buscar o quadro anterior na memória.
    gl.clear(gl.DEPTH_BUFFER_BIT | (touch ? gl.COLOR_BUFFER_BIT : 0));

    gl.useProgram(pin.program);
    gl.bindVertexArray(solid);
    light(pin.at);
    gl.uniform1i(pin.at("uForms"), UNIT.forms);
    gl.uniform1i(pin.at("uSurface"), UNIT.surface);
    gl.uniform2i(pin.at("uHalf"), ground?.half.x ?? 0, ground?.half.z ?? 0);
    gl.uniformMatrix4fv(pin.at("uView"), false, matrix);
    gl.uniform3f(pin.at("uEye"), ...lens.from);
    gl.uniform1f(pin.at("uMix"), shift);
    gl.uniform1f(pin.at("uTime"), time);
    gl.uniform1i(pin.at("uHot"), hot);
    gl.uniform4fv(pin.at("uNode"), nodes);
    gl.uniform4f(pin.at("uTrail"), trail.front * TRAIL.gap, trail.centre * TRAIL.gap, trail.count, trail.amp);
    gl.uniform4f(pin.at("uArc"), arc.from, arc.to, pointed.value, Number(arc.loss));
    gl.uniform4f(pin.at("uPassed"), ...passed);
    gl.uniform4f(pin.at("uPointer"), pointer.x, pointer.y, effort.value, aspect);
    gl.uniform3f(pin.at("uGreen"), ...linear(tint));
    gl.uniform3f(pin.at("uAmber"), ...linear([0.94, 0.72, 0.29]));
    gl.uniform2f(pin.at("uFog"), ...shot.fog);
    gl.uniform1f(pin.at("uKey"), shot.key);
    gl.uniform4f(pin.at(`uShift[${kinds.indexOf(one.kind)}]`), ...a.shift);
    if (two.kind !== one.kind) gl.uniform4f(pin.at(`uShift[${kinds.indexOf(two.kind)}]`), ...b.shift);
    knobs(state, pin.at);
    gl.drawElementsInstanced(gl.TRIANGLES, mesh.index.length, gl.UNSIGNED_BYTE, 0, count);

    // O fundo por último, só onde nenhum pino foi desenhado.
    gl.bindVertexArray(empty);
    gl.disable(gl.CULL_FACE);
    gl.depthFunc(gl.LEQUAL);
    gl.useProgram(programs.ground.program);
    light(programs.ground.at);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.depthFunc(gl.LESS);
    gl.disable(gl.DEPTH_TEST);

    if (soft) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, soft.frame);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, main.frame);
      gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
    } else {
      gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]);
    }

    if (halo) {
      gl.useProgram(programs.halo.program);
      gl.uniform1i(programs.halo.at("uImage"), UNIT.image);
      const smear = (from: Plate, to: Plate, x: number, y: number, cut: number) => {
        bind("image", gl.TEXTURE_2D, from.texture);
        gl.bindFramebuffer(gl.FRAMEBUFFER, to.frame);
        if (touch) gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.COLOR_ATTACHMENT0]);
        fit(programs.halo.at, from !== main);
        gl.viewport(0, 0, to.width, to.height);
        gl.uniform2f(programs.halo.at("uStep"), x / to.width, y / to.height);
        gl.uniform1f(programs.halo.at("uCut"), cut);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      };
      const { near, far } = stage;
      smear(main, near[0], 1, 0, 1);
      smear(near[0], near[1], 0, 1, 0);
      smear(near[1], far[0], 1, 0, 0);
      smear(far[0], far[1], 0, 1, 0);
      smear(far[1], far[0], 1.6, 0, 0);
      smear(far[0], far[1], 0, 1.6, 0);
    }

    paintMask(state);
    const { wave, split } = strain(state, seconds);
    const final = programs.final;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, main.width, main.height);
    gl.useProgram(final.program);
    light(final.at, main.width, main.height);
    fit(final.at, false);
    bind("image", gl.TEXTURE_2D, main.texture);
    bind("near", gl.TEXTURE_2D, stage.near[1].texture);
    bind("far", gl.TEXTURE_2D, stage.far[1].texture);
    gl.uniform1i(final.at("uImage"), UNIT.image);
    gl.uniform1i(final.at("uNear"), UNIT.near);
    gl.uniform1i(final.at("uFar"), UNIT.far);
    gl.uniform1i(final.at("uQuiet"), UNIT.quiet);
    gl.uniform1f(final.at("uHalo"), halo ? 1 : 0);
    gl.uniform1f(final.at("uShown"), shown);
    gl.uniform1f(final.at("uTime"), time);
    // A frente da onda anda com a passagem, da esquerda para a direita, como os pinos.
    gl.uniform4f(final.at("uBend"), wave, split, lerp(-0.25, 1.25, state.mix), Math.sign(state.rush) || 1);
    gl.uniform4f(final.at("uTorch"), torch.x, torch.y, tall ? 0.2 : 0.27, torch.on.value);
    gl.uniform4f(final.at("uGrid"), drift.x * 3, (state.scroll ?? 0) * 0.45 - drift.y * 3, MESH, main.width / cssWidth);
    gl.uniform1f(final.at("uVeil"), veil.value);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  }

  function project(scene: SceneName, points: readonly Vec3[]) {
    const { kind } = scenes[scene];
    const [left, top, near, scale] = placed[kind] ?? [0, 0, 0, 1];
    // O giro do grafo e os planos da nuvem são contas do shader. Aqui elas se repetem, para o rótulo ir junto.
    const { yaw, pitch } = kind === "graph" ? facing() : { yaw: 0, pitch: 0 };
    const [cos, sin, cosUp, sinUp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
    const out = new Float32Array(points.length * 3);
    points.forEach(([px, py, pz], index) => {
      const high = kind === "cloud" ? py + cloudPlane(py, pz) * opened : py;
      const deep = pz * cos + px * sin;
      const x = (px * cos - pz * sin) * scale + left;
      const y = (high * cosUp - deep * sinUp) * scale + top;
      const z = (deep * cosUp + high * sinUp) * scale + near;
      const row = (axis: number) => matrix[axis]! * x + matrix[axis + 4]! * y + matrix[axis + 8]! * z + matrix[axis + 12]!;
      const depth = Math.max(row(3), 0.001);
      out[index * 3] = (row(0) / depth + 1) * 0.5 * cssWidth;
      out[index * 3 + 1] = (1 - row(1) / depth) * 0.5 * cssHeight;
      out[index * 3 + 2] = (lens.zoom * cssHeight * 0.5 * scale) / depth;
    });
    return out;
  }

  /** O mostrador em uma moldura solta: ele divide a tela com o texto, e a máscara de leitura não pode cobri-lo. */
  function ringOf({ from, to, mix, views }: FieldState): LiveRing | null {
    const first = scenes[from].kind === "dial";
    if (!first && scenes[to].kind !== "dial") return null;
    const view = views[first ? 0 : 1];
    const strength = gaugeOf(view) * (first ? 1 - mix : mix);
    if (!view.anchor || strength === 0) return null;
    const { x, y, size } = view.anchor;
    return { x: (x + 1) * 0.5 * cssWidth, y: (1 - y) * 0.5 * cssHeight, radius: (size * cssHeight) / 2, strength };
  }

  function paintMask(state: FieldState) {
    const boxes = state.quiet;
    const ring = ringOf(state);
    const key = [...boxes.map(({ left, top, right, bottom }) => [left, top, right, bottom]), ring ? [ring.x, ring.y, ring.radius, ring.strength * 50] : []].map((sides) => sides.map(Math.round).join()).join(";");
    if (key === quietKey) return;
    quietKey = key;
    paintQuiet(quietPixels, boxes, cssWidth, cssHeight, ring);
    bind("quiet", gl.TEXTURE_2D, quietTexture);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, QUIET.columns, QUIET.rows, gl.RED, gl.UNSIGNED_BYTE, quietPixels);
  }

  const listening = new AbortController();
  canvas.addEventListener("webglcontextlost", () => onLost(), { once: true, signal: listening.signal });

  return {
    frame(now, state) {
      const gap = last ? now - last : 16;
      if (gl.isContextLost() || !Object.values(programs).every(({ ready }) => ready())) return "wait";
      const turn = choose(scenes[state.from].kind, scenes[state.to].kind, state.mix);
      if (!turn) return "wait";
      if (touch) {
        if (last) pacer.tell(gap, state.busy === true);
        owed += gap / 1000;
        const rate = rateNow(state.busy === true || !surfaceCalm());
        last = now;
        if (rate === 0 || owed * 1000 < pacer.wait(rate)) return "skip";
      }
      odd = !odd;
      if (last && !touch) pace(gap);
      last = now;
      const seconds = touch ? Math.min(owed, 0.1) : Math.min(gap / 1000, 0.05);
      owed = 0;
      time += seconds;
      advance(seconds, state.rush);
      shown = Math.min(shown + seconds / 0.7, 1);
      const calmness = 1 - Math.exp(-seconds * 2.2);
      drift.x += (gaze.x - drift.x) * calmness;
      drift.y += (gaze.y - drift.y) * calmness;
      // Em alturas de tela por segundo, no relógio de verdade: num quadro atrasado o ponteiro andou mais, e não mais rápido.
      const speed = Math.hypot((pointer.x - pointer.lastX) * aspect, pointer.y - pointer.lastY) / 2 / Math.max(gap / 1000, 0.001);
      [pointer.lastX, pointer.lastY] = [pointer.x, pointer.y];
      // A raiz deixa ver a passada lenta sem que a rápida exploda: do devagar ao teto, a reação só dobra.
      effort.target = pointer.on ? Math.min(Math.sqrt(speed / FULL_SPEED), 1) : 0;
      effort.step(seconds);
      const skip = !touch && (half || (thrift && refresh < 20));
      if (skip && odd) return "skip";
      ensure(turn.pass.from);
      if (turn.mix > 0) ensure(turn.pass.to);
      measure(() => render(state, turn.pass, turn.mix, skip ? seconds * 2 : seconds));
      return "drawn";
    },
    resize() {
      const [width, height] = [canvas.clientWidth, canvas.clientHeight];
      if (!width || !height || (width === cssWidth && height === cssHeight && stage)) return;
      [cssWidth, cssHeight] = [width, height];
      aspect = width / height;
      if (!stage) {
        const wanted = Math.min(devicePixelRatio, LADDER[0]!.dpr);
        step = LADDER.findIndex(({ dpr }) => width * height * Math.min(dpr, wanted) ** 2 <= START_PIXELS);
        if (step < 0) step = 2;
        quality = LADDER[step]!;
        const fits = PACES.findIndex(({ share }) => width * height * (Math.min(devicePixelRatio, quality.dpr) * share) ** 2 <= TOUCH_PIXELS);
        // Tela de toque grande demais para qualquer degrau: começa no mais leve, e sobe se o aparelho aguentar.
        pacer = new Pacer(fits < 0 ? PACES.length - 1 : fits);
      }
      setStage();
      quietKey = "";
    },
    pointer(x, y, press) {
      pointer.x = (x / cssWidth) * 2 - 1;
      pointer.y = 1 - (y / cssHeight) * 2;
      // Quem chega de fora, ou encosta o dedo, aparece ali: não veio correndo do último lugar.
      if (!pointer.on) [pointer.lastX, pointer.lastY] = [pointer.x, pointer.y];
      pointer.on = true;
      pointer.press ||= press;
      [gaze.x, gaze.y] = [pointer.x, pointer.y];
    },
    leave() {
      pointer.on = false;
      gaze.x = gaze.y = 0;
    },
    sweep(run, speed) {
      wave.run = clamp(run);
      if (Math.abs(speed) > 0.02) wave.way = Math.sign(speed);
      wave.power.target = Math.min(Math.sqrt(Math.abs(speed) / FULL_SCROLL), 1);
    },
    lean(x, y) {
      [tilt.x.target, tilt.y.target] = [x, y];
    },
    signal(name, value) {
      if (value instanceof Float32Array) {
        nodes = value;
        return;
      }
      if (typeof value === "object" && value) {
        if ("loss" in value) arc = value;
        else if ("front" in value) trail = value;
        else if ("yaw" in value) orbit = value;
        else peep = value;
      }
      if (name === "arc") pointed.target = value ? 1 : 0;
      if (typeof value === "object") return;
      const number = Number(value ?? 0);
      if (name === "score") {
        if (Math.abs(score.target - number) > 0.001) flash.score = 1;
        score.target = clamp(number);
      } else if (name === "focus") focus.forEach((item, index) => (item.target = index === number ? 1 : 0));
      else if (name === "gate") passed[number] = 1;
      else if (name === "refuse") {
        refused = { gate: number, power: 1 };
        jolt = 1;
      }
      else if (name === "scan") scanning = 2.4;
      else if (name === "seek") seek.target = clamp(number);
      else if (name === "zone") {
        if (number >= 0) {
          zone = number;
          jolt = 1;
        }
        down.target = number >= 0 ? 1 : 0;
      } else if (name === "hot") {
        if (number) hot = number;
        heat.target = number ? 1 : 0;
      } else if (name === "veil") veil.target = clamp(number);
      else if (name === "reveal") reveal = number;
      else if (name === "pulse" && ground) ground.surface.tap(ground.summit.x + ground.half.x, ground.summit.z + ground.half.z);
    },
    project,
    photo: sample,
    lit() {
      if (!ground || ground.surface.calm) return 0;
      const { surface, presence, present } = ground;
      let count = 0;
      for (let at = 0; at < presence.length; at += 1) if (presence[at]! > 0.2 && surface.data[at]! > LIT) count += 1;
      return count / present;
    },
    prepare(route) {
      const kind = route.map((name) => scenes[name].kind).find((name) => !built.has(name));
      if (kind) {
        ensure(kind);
        return true;
      }
      // Um programa por vez: o driver compila em paralelo, mas não precisa de oito na fila.
      for (let i = 1; i < route.length; i += 1) {
        const pass = passage(scenes[route[i - 1]!].kind, scenes[route[i]!].kind);
        if (!pass.ready()) return true;
      }
      return false;
    },
    save(on) {
      thrift = on;
    },
    stats: () => (touch ? { gpu, step: pacer.level, half: pacer.pace.rate < 60, refresh: pacer.refresh } : { gpu, step, half, refresh }),
    destroy() {
      listening.abort();
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
