import { PHONE_SHARE, totalTests } from "@/content/suites";
import { onFrame } from "@/lib/frame";
import { type Field, fields, layoutPins } from "./layout";
import { fragmentShader, vertexShader } from "./shaders";

type Vec3 = readonly [x: number, y: number, z: number];

interface Pose {
  eye: Vec3;
  target: Vec3;
}

interface View {
  field: Field;
  fov: number;
  /** Distâncias em que a malha começa e termina de sumir no fundo. */
  fog: readonly [near: number, far: number];
  landscape: Pose;
  plan: Pose;
}

interface ReliefOptions {
  pins: number;
  view: View;
  /** No toque: câmera parada, e o campo só se mexe enquanto há gesto ou pulso. */
  touch: boolean;
  onLost: () => void;
}

interface Place {
  host: HTMLElement;
  /** Na abertura a câmera sobe quando a seção sai; no fechamento, desce quando ela chega. */
  arc: "sai" | "chega";
  /** Cume aceso em repouso. Sem isto, o verde só aparece com um toque ou um pulso. */
  lit: boolean;
  /** O primeiro quadro já está desenhado nesta moldura. */
  onReady: () => void;
}

export interface ReliefEngine {
  /** Leva a cena para uma moldura. A página tem duas, que nunca estão na tela juntas: uma cena só atende as duas. */
  place: (place: Place) => void;
  run: (on: boolean) => void;
  /** Ondas automáticas: de tempos em tempos os pinos acendem da esquerda para a direita, como testes passando no CI. */
  waves: (on: boolean) => void;
  /** Onda de carga que sai do cume e atravessa o campo uma vez. */
  pulse: () => void;
  destroy: () => void;
}

/** Um pino por teste. No celular, um para cada quatro: menos trabalho por quadro e barras maiores na tela pequena. */
export const scenes = {
  wide: {
    pins: totalTests,
    view: {
      field: fields.wide,
      fov: 27,
      fog: [118, 228],
      landscape: { eye: [-52, 38, 112], target: [-4, 17, 0] },
      plan: { eye: [-20, 176, 70], target: [-9, 0, 6] },
    },
  },
  phone: {
    pins: totalTests / PHONE_SHARE,
    view: {
      field: fields.phone,
      fov: 34,
      fog: [100, 170],
      landscape: { eye: [-24, 34, 84], target: [2, 8, 0] },
      plan: { eye: [-24, 34, 84], target: [2, 8, 0] },
    },
  },
} as const satisfies Record<string, { pins: number; view: View }>;

const MAX_DPR = 1.5;
const LATE_FRAME = 0.0205;
const WINDOW = 90;
/** Subida rápida e descida lenta, como um medidor de carga. */
const ATTACK = 9;
const RELEASE = 1.5;
const REACH = 5.4;
const PULSE_SECONDS = 0.9;
const PULSE_WIDTH = 5;
const MAX_HEIGHT = 34;
/**
 * A frente da onda automática anda de -1 a 1, de uma ponta à outra do campo, e segue até o último pino apagar.
 * No toque ela é mais lenta, e a cena dorme no intervalo.
 */
const WAVE = {
  from: -1.1,
  to: 2.3,
  idle: -9,
  first: 3000,
  spread: 2000,
  mouse: { seconds: 2.6, rest: 1600 },
  touch: { seconds: 4.2, rest: 3200 },
};
/** O pente: raio na tela, em pixels, e a mola que devolve cada pino ao lugar com uma ondulação curta. */
const COMB = { radius: 120, grip: 1.3, stiffness: 88, damping: 4.6, limit: 0.62 };
/** Ponto da onda, em segundos, em que o cume está aceso: é o quadro do pôster, o da entrada e o do repouso no toque. */
const START = 15;

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: Vec3): Vec3 => {
  const length = Math.hypot(...a) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
};
const lerp = (a: Vec3, b: Vec3, t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp = (value: number) => Math.min(Math.max(value, 0), 1);

const linear = (hex: number): Vec3 => {
  const channel = (shift: number) => {
    const value = ((hex >> shift) & 255) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return [channel(16), channel(8), channel(0)];
};

/** Topo, frente e lados: a câmera nunca vê o fundo nem a base, então eles não existem. */
const FACES = [
  { normal: [0, 1, 0], corners: [[-0.5, 1, 0.5], [0.5, 1, 0.5], [0.5, 1, -0.5], [-0.5, 1, -0.5]] },
  { normal: [0, 0, 1], corners: [[-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 1, 0.5], [-0.5, 1, 0.5]] },
  { normal: [-1, 0, 0], corners: [[-0.5, 0, -0.5], [-0.5, 0, 0.5], [-0.5, 1, 0.5], [-0.5, 1, -0.5]] },
  { normal: [1, 0, 0], corners: [[0.5, 0, 0.5], [0.5, 0, -0.5], [0.5, 1, -0.5], [0.5, 1, 0.5]] },
];
const CORNERS = [[0, 0], [1, 0], [1, 1], [0, 1]];

/** A cena inteira é uma malha instanciada e um shader: WebGL2 puro resolve, sem motor 3D. */
export function createRelief({ pins: count, view, touch, onLost }: ReliefOptions): ReliefEngine | null {
  const canvas = document.createElement("canvas");
  canvas.className = "absolute inset-0 size-full";
  const gl = canvas.getContext("webgl2", {
    antialias: true,
    alpha: false,
    stencil: false,
    powerPreference: touch ? "low-power" : "high-performance",
    // Sem placa de vídeo, como em máquina virtual ou acesso remoto, quem desenharia é o processador, e a página inteira
    // sentiria. O navegador recusa a cena, e fica o pôster.
    failIfMajorPerformanceCaveat: true,
  });
  if (!gl) return null;

  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertexShader], [gl.FRAGMENT_SHADER, fragmentShader]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);

  const pins = layoutPins(count, view.field);
  const load = new Float32Array(pins.count);
  const loadBuffer = gl.createBuffer();
  /** Inclinação de cada pino sob o pente, e a velocidade dela. No toque não há pente. */
  const lean = new Float32Array(touch ? 0 : pins.count * 2);
  const sway = new Float32Array(lean.length);
  const leanBuffer = gl.createBuffer();
  uploadMesh();

  /** Altura de cada célula, para o ponteiro tocar a encosta e não o chão atrás dela. */
  const half = { x: Math.ceil(pins.width / 2) + 2, z: Math.ceil(pins.depth / 2) + 2 };
  const stride = half.x * 2 + 1;
  const ground = new Float32Array(stride * (half.z * 2 + 1));
  for (let i = 0; i < pins.count; i += 1) {
    const at = (pins.cell[i * 2 + 1]! + half.z) * stride + pins.cell[i * 2]! + half.x;
    ground[at] = (1 + pins.hill[i]! * 20) * pins.fade[i]!;
  }
  const heightAt = (x: number, z: number) => {
    const column = Math.round(x) + half.x;
    const row = Math.round(z) + half.z;
    return column < 0 || column >= stride || row < 0 ? 0 : (ground[row * stride + column] ?? 0);
  };

  const matrix = new Float32Array(16);
  let uniforms: Record<"uView" | "uTime" | "uPlan" | "uRest" | "uEye" | "uWave", WebGLUniformLocation | null> | undefined;
  /** Moldura em que a cena está. */
  let current: Place | undefined;
  let maxDpr = MAX_DPR;
  let cssHeight = 1;
  let allowed = false;
  let stopFrames: (() => void) | undefined;
  let last = 0;
  let time = START;
  let plan = 0;
  let frames = 0;
  let late = 0;
  let strained = false;
  let calm = true;
  let combed = false;
  let waving = false;
  let waveTimer: ReturnType<typeof setTimeout> | undefined;
  let wave = WAVE.idle;
  let power = 0;
  let pressing = false;
  let awakeUntil = 0;
  const pointer = { x: 0, y: 0 };
  const drift = { x: 0, y: 0 };
  const hit = { x: 0, z: 0 };
  let pulses: Array<{ x: number; z: number; age: number }> = [];

  function uploadMesh() {
    if (!gl) return;
    gl.bindVertexArray(gl.createVertexArray());
    const attribute = (location: number, size: number, data: Float32Array, perPin: boolean, buffer = gl.createBuffer()) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, data === load || data === lean ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0);
      if (perPin) gl.vertexAttribDivisor(location, 1);
    };
    const shape = new Float32Array(pins.count * 2);
    for (let i = 0; i < pins.count; i += 1) shape.set([pins.hill[i]!, pins.fade[i]!], i * 2);
    attribute(0, 3, new Float32Array(FACES.flatMap((face) => face.corners.flat())), false);
    attribute(1, 3, new Float32Array(FACES.flatMap((face) => CORNERS.flatMap(() => face.normal))), false);
    attribute(2, 2, new Float32Array(FACES.flatMap(() => CORNERS.flat())), false);
    attribute(3, 2, pins.cell, true);
    attribute(4, 3, pins.seed, true);
    attribute(5, 2, shape, true);
    attribute(6, 1, load, true, loadBuffer);
    if (!touch) attribute(7, 2, lean, true, leanBuffer);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    const triangles = FACES.flatMap((_, i) => [0, 1, 2, 0, 2, 3].map((corner) => i * 4 + corner));
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(triangles), gl.STATIC_DRAW);
  }

  /** O sentido "para a direita" da tela, no chão do campo, com uma ponta em -1 e a outra em 1. */
  function across() {
    const { eye, target } = view.landscape;
    const [x, , z] = unit(cross(sub(target, eye), [0, 1, 0]));
    const reach = Math.hypot((x * pins.width) / 2, (z * pins.depth) / 2);
    return [x / reach, z / reach] as const;
  }

  function resize() {
    if (!current) return;
    const dpr = Math.min(devicePixelRatio, maxDpr);
    cssHeight = current.host.clientHeight || cssHeight;
    const width = Math.round(current.host.clientWidth * dpr);
    const height = Math.round(cssHeight * dpr);
    if (!width || !height || (canvas.width === width && canvas.height === height)) return;
    canvas.width = width;
    canvas.height = height;
    // Trocar o tamanho apaga o desenho: refaz na hora, sem esperar o próximo quadro, que pode não vir se a cena dorme.
    draw();
  }

  /** Câmera do quadro: posição, base ortonormal e a matriz que vai para o shader. */
  function camera() {
    const landscape = view.landscape;
    const eye = lerp(landscape.eye, view.plan.eye, plan);
    const from: Vec3 = [eye[0] + drift.x * 5, eye[1] + drift.y * 2.5, eye[2]];
    const front = unit(sub(lerp(landscape.target, view.plan.target, plan), from));
    const side = unit(cross(front, [0, 1, 0]));
    const up = cross(side, front);
    const zoom = 1 / Math.tan((view.fov * Math.PI) / 360);
    const aspect = canvas.width / canvas.height;
    const [near, far] = [10, 420];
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
    return { from, front, side, up, zoom, aspect };
  }

  /** Segue o raio do ponteiro até a primeira encosta. Apontar para o céu não toca em nada. */
  function touchGround({ from, front, side, up, zoom, aspect }: ReturnType<typeof camera>) {
    const x = (pointer.x * aspect) / zoom;
    const y = pointer.y / zoom;
    const ray: Vec3 = [front[0] + side[0] * x + up[0] * y, front[1] + side[1] * x + up[1] * y, front[2] + side[2] * x + up[2] * y];
    if (ray[1] > -0.02) return null;
    const start = Math.max((MAX_HEIGHT - from[1]) / ray[1], 0);
    const end = -from[1] / ray[1];
    for (let step = 0; step <= 64; step += 1) {
      const t = start + ((end - start) * step) / 64;
      const point = { x: from[0] + ray[0] * t, z: from[2] + ray[2] * t };
      if (from[1] + ray[1] * t <= heightAt(point.x, point.z)) return point;
    }
    return null;
  }

  function simulate(delta: number) {
    pulses = pulses.filter((pulse) => (pulse.age += delta) < PULSE_SECONDS);
    if (calm && power < 0.002 && pulses.length === 0) return;
    const rise = 1 - Math.exp(-delta * ATTACK);
    const fall = 1 - Math.exp(-delta * RELEASE);
    const spread = 1 / (2 * REACH * REACH);
    const reach = pins.width * 0.62;
    let peak = 0;
    for (let i = 0; i < pins.count; i += 1) {
      const x = pins.cell[i * 2]!;
      const z = pins.cell[i * 2 + 1]!;
      const near = (x - hit.x) ** 2 + (z - hit.z) ** 2;
      let wanted = near < 260 ? Math.exp(-near * spread) * power : 0;
      for (const pulse of pulses) {
        const progress = pulse.age / PULSE_SECONDS;
        const gap = (Math.hypot(x - pulse.x, z - pulse.z) - progress * reach) / PULSE_WIDTH;
        if (gap > -3 && gap < 3) wanted = Math.max(wanted, Math.exp(-gap * gap) * (1 - progress * 0.55));
      }
      const current = load[i]!;
      const next = current + (wanted - current) * (wanted > current ? rise : fall);
      load[i] = next;
      if (next > peak) peak = next;
    }
    calm = peak < 0.004;
    if (calm) load.fill(0);
    uploadLoad();
  }

  function uploadLoad() {
    gl!.bindBuffer(gl!.ARRAY_BUFFER, loadBuffer);
    gl!.bufferSubData(gl!.ARRAY_BUFFER, 0, load);
  }

  /** Os pinos perto do ponteiro se deitam no sentido do gesto, e a mola os devolve oscilando. `drag` é em células por segundo. */
  function comb(delta: number, drag: { x: number; z: number } | null, radius: number) {
    if (!drag && !combed) return;
    const spread = 2 / (radius * radius);
    const far = radius * radius * 2.2;
    let peak = 0;
    for (let i = 0; i < pins.count; i += 1) {
      const ix = i * 2;
      const iz = ix + 1;
      let pushX = 0;
      let pushZ = 0;
      if (drag) {
        const near = (pins.cell[ix]! - hit.x) ** 2 + (pins.cell[iz]! - hit.z) ** 2;
        if (near < far) {
          const grip = Math.exp(-near * spread) * COMB.grip;
          pushX = drag.x * grip;
          pushZ = drag.z * grip;
        }
      }
      const vx = sway[ix]! + (pushX - COMB.stiffness * lean[ix]! - COMB.damping * sway[ix]!) * delta;
      const vz = sway[iz]! + (pushZ - COMB.stiffness * lean[iz]! - COMB.damping * sway[iz]!) * delta;
      sway[ix] = vx;
      sway[iz] = vz;
      const x = Math.min(Math.max(lean[ix]! + vx * delta, -COMB.limit), COMB.limit);
      const z = Math.min(Math.max(lean[iz]! + vz * delta, -COMB.limit), COMB.limit);
      lean[ix] = x;
      lean[iz] = z;
      const energy = Math.abs(x) + Math.abs(z) + (Math.abs(vx) + Math.abs(vz)) * 0.1;
      if (energy > peak) peak = energy;
    }
    combed = peak > 0.004;
    if (!combed) rest();
    uploadLean();
  }

  function rest() {
    lean.fill(0);
    sway.fill(0);
  }

  function uploadLean() {
    if (touch) return;
    gl!.bindBuffer(gl!.ARRAY_BUFFER, leanBuffer);
    gl!.bufferSubData(gl!.ARRAY_BUFFER, 0, lean);
  }

  /** Marca a próxima onda. O intervalo varia um pouco, para não virar metrônomo. */
  function nextWave(delay: number) {
    clearTimeout(waveTimer);
    if (!waving || !allowed) return;
    waveTimer = setTimeout(() => {
      wave = WAVE.from;
      wake(0);
    }, delay);
  }

  function draw() {
    if (!gl || !uniforms) return;
    const shot = camera();
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(uniforms.uView, false, matrix);
    gl.uniform3f(uniforms.uEye, ...shot.from);
    gl.uniform1f(uniforms.uTime, time);
    gl.uniform1f(uniforms.uPlan, plan);
    gl.uniform1f(uniforms.uWave, wave);
    gl.drawElementsInstanced(gl.TRIANGLES, FACES.length * 6, gl.UNSIGNED_BYTE, 0, pins.count);
    return shot;
  }

  function tick(now: number) {
    if (!current) return;
    const raw = last ? (now - last) / 1000 : 0;
    const delta = Math.min(raw, 0.05);
    last = now;
    time += delta;
    const ease = 1 - Math.exp(-delta * 5);

    if (!touch) {
      const box = current.host.getBoundingClientRect();
      const away = current.arc === "sai" ? -box.top / box.height : (box.bottom - innerHeight) / Math.min(box.height, innerHeight);
      const progress = clamp(away);
      plan += (progress * progress * (3 - 2 * progress) - plan) * ease;
      drift.x += ((pressing ? pointer.x : 0) - drift.x) * ease * 0.5;
      drift.y += ((pressing ? pointer.y : 0) - drift.y) * ease * 0.5;
    }

    const pace = WAVE[touch ? "touch" : "mouse"];
    if (wave > WAVE.idle) wave += (delta * 2) / pace.seconds;
    if (wave > WAVE.to) {
      wave = WAVE.idle;
      nextWave(pace.rest + Math.random() * WAVE.spread);
    }

    const shot = draw();
    const spot = pressing && shot ? touchGround(shot) : null;
    let drag: { x: number; z: number } | null = null;
    if (spot) {
      const landing = power < 0.02;
      const follow = landing ? 1 : 1 - Math.exp(-delta * 14);
      const step = { x: (spot.x - hit.x) * follow, z: (spot.z - hit.z) * follow };
      hit.x += step.x;
      hit.z += step.z;
      // No primeiro toque o ponto salta para onde o ponteiro está: isso não é gesto.
      if (!landing && delta > 0) drag = { x: step.x / delta, z: step.z / delta };
    }
    power += ((spot ? 1 : 0) - power) * (1 - Math.exp(-delta * (spot ? ATTACK : 4)));
    simulate(delta);
    if (!touch && shot && delta > 0) {
      const distance = Math.hypot(shot.from[0] - hit.x, shot.from[1], shot.from[2] - hit.z);
      comb(delta, drag, (COMB.radius * 2 * distance) / (shot.zoom * cssHeight));
    }

    // Um quadro atrasado pode chegar depois do prazo com o pulso ainda na fila: com luz por vir, a cena não dorme.
    if (touch && now > awakeUntil && calm && pulses.length === 0 && power < 0.002 && wave === WAVE.idle) return sleep();

    // Janela de um segundo e meio, com mais de 1 em cada 15 quadros atrasado. Duas seguidas baixam a resolução antes
    // de perder fluidez; uma só pode ser outro programa abrindo, e não vale perder nitidez pelo resto da visita.
    frames += 1;
    if (raw > LATE_FRAME) late += 1;
    if (frames % WINDOW === 0) {
      const slow = frames > WINDOW && late > WINDOW / 15;
      if (slow && strained) {
        maxDpr = Math.max(0.75, Math.min(maxDpr, devicePixelRatio) - 0.25);
        resize();
      }
      strained = slow;
      late = 0;
    }
  }

  function sleep() {
    stopFrames?.();
    stopFrames = undefined;
    last = 0;
  }

  function wake(milliseconds: number) {
    awakeUntil = Math.max(awakeUntil, performance.now() + milliseconds);
    if (allowed && uniforms) stopFrames ??= onFrame(tick);
  }

  function pulse() {
    if (!allowed) return;
    let summit = 0;
    for (let i = 0; i < pins.count; i += 1) if (pins.hill[i]! * pins.fade[i]! > pins.hill[summit]! * pins.fade[summit]!) summit = i;
    pulses.push({ x: pins.cell[summit * 2]!, z: pins.cell[summit * 2 + 1]!, age: 0 });
    wake(PULSE_SECONDS * 1000);
  }

  function onPointer(event: PointerEvent) {
    if (!current) return;
    const box = current.host.getBoundingClientRect();
    pointer.x = ((event.clientX - box.left) / box.width) * 2 - 1;
    pointer.y = 1 - ((event.clientY - box.top) / box.height) * 2;
    pressing = Math.abs(pointer.y) < 1;
    if (pressing && touch) wake(600);
  }
  const onLeave = () => {
    pressing = false;
  };

  const observer = new ResizeObserver(resize);
  const listening = new AbortController();
  const listen = { passive: true, signal: listening.signal } as const;
  canvas.addEventListener("webglcontextlost", onLost, { once: true, signal: listening.signal });
  if (touch) {
    // A seção, e não a moldura: o relevo fica atrás do conteúdo, e o toque nunca chega nele.
    window.addEventListener("pointerdown", (event) => event.target instanceof Element && event.target.closest("section")?.contains(canvas) && onPointer(event), listen);
    for (const end of ["pointerup", "pointercancel"] as const) window.addEventListener(end, onLeave, listen);
  } else {
    window.addEventListener("pointermove", (event) => event.pointerType === "mouse" && onPointer(event), listen);
    document.documentElement.addEventListener("pointerleave", onLeave, listen);
  }

  /** Compilar pode levar dezenas de milissegundos: onde dá, espera o driver sem travar a página. */
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const stopWaiting = onFrame(() => {
    if (!gl.isContextLost() && parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) return;
    stopWaiting();
    if (gl.isContextLost()) return;
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return onLost();
    gl.useProgram(program);
    const at = (name: string) => gl.getUniformLocation(program, name);
    uniforms = { uView: at("uView"), uTime: at("uTime"), uPlan: at("uPlan"), uRest: at("uRest"), uEye: at("uEye"), uWave: at("uWave") };
    gl.uniform3f(at("uInk"), ...linear(0xf1f5f3));
    gl.uniform3f(at("uStone"), ...linear(0x111614));
    gl.uniform3f(at("uNight"), ...linear(0x060807));
    gl.uniform3f(at("uPhosphor"), ...linear(0x00e599));
    gl.uniform2f(at("uFog"), ...view.fog);
    gl.uniform2f(at("uAcross"), ...across());
    gl.clearColor(6 / 255, 8 / 255, 7 / 255, 1);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    show();
  });

  function show() {
    if (!current || !uniforms) return;
    gl!.uniform1f(uniforms.uRest, current.lit ? 1 : 0);
    current.host.append(canvas);
    observer.observe(current.host);
    resize();
    draw();
    current.onReady();
    if (allowed) wake(0);
  }

  return {
    place(next) {
      sleep();
      observer.disconnect();
      current = next;
      // Volta ao quadro do pôster que ela vai cobrir, sem o rastro do ponteiro na moldura anterior.
      time = START;
      plan = next.arc === "chega" && !touch ? 1 : 0;
      pressing = false;
      power = 0;
      drift.x = 0;
      drift.y = 0;
      pulses = [];
      wave = WAVE.idle;
      load.fill(0);
      uploadLoad();
      combed = false;
      rest();
      uploadLean();
      show();
    },
    run(on) {
      if (on === allowed) return;
      allowed = on;
      if (on) {
        wake(0);
        nextWave(WAVE.first);
      } else {
        sleep();
        clearTimeout(waveTimer);
        wave = WAVE.idle;
      }
    },
    waves(on) {
      if (on === waving) return;
      waving = on;
      nextWave(WAVE.first);
    },
    pulse,
    destroy() {
      allowed = false;
      clearTimeout(waveTimer);
      sleep();
      stopWaiting();
      listening.abort();
      observer.disconnect();
      canvas.remove();
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
