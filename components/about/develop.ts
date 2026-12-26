import { onFrame, page } from "@/lib/frame";
import { gaze } from "@/lib/gaze";
import { fitCanvas, loadTexture, makeBrush, sharpness, sourceOf } from "@/lib/gl";
import { FINE } from "@/lib/use-media";

/*
 * A foto viva. Um mapa de profundidade diz o que está perto e o que está longe, e o olhar desloca cada ponto conforme a
 * distância dele. No celular o olhar é a rolagem: a foto vira de um lado para o outro enquanto sobe pela tela. O ponteiro
 * deixa um rastro que escorre como tinta: por onde ele passa, a foto se parte em quadradinhos e some, deixando ver os
 * pinos do fundo, e depois se refaz sozinha.
 */

/** Até quanto o que está mais longe ou mais perto anda, em fração da largura e da altura da foto. */
const SHIFT = [0.036, 0.02] as const;
/** A profundidade que fica parada: a do rosto. Quem anda é o fundo, atrás dele, e os braços, na frente. */
const FOCUS = 0.52;
/** Malha em que o rastro é calculado, e o raio do pincel em fração da largura. */
const PAPER = { width: 96, height: 120 };
const BRUSH = 0.27;
/** Quantos quadradinhos cabem na largura da foto. Cada um cobre dois pinos do fundo. */
const COLUMNS = 46;
/** O empurrão máximo do ponteiro, em larguras de foto por segundo. */
const PUSH = 1.5;

const TRAIL = `
uniform sampler2D uWas;
uniform vec4 uStroke;  // de onde e para onde o ponteiro foi neste quadro
uniform vec4 uHand;    // velocidade dele, força e segundos do quadro
uniform float uRatio;

void main() {
  float passed = uHand.w;
  // O que foi arrastado continua escorrendo na mesma direção, cada vez mais devagar.
  vec4 was = texture(uWas, v - texture(uWas, v).xy * passed * 0.9);
  was.xy *= exp(-passed * 3.2);
  was.z *= exp(-passed * 1.8);
  vec2 square = vec2(1.0, uRatio);
  vec2 from = uStroke.xy * square;
  vec2 path = uStroke.zw * square - from;
  vec2 to = v * square - from;
  float far = length(to - path * clamp(dot(to, path) / max(dot(path, path), 0.000001), 0.0, 1.0)) / ${BRUSH};
  float ink = (1.0 - smoothstep(0.3, 1.0, far)) * uHand.z;
  color = vec4(mix(was.xy, uHand.xy, ink * min(passed * 14.0, 1.0)), max(was.z, ink), 1.0);
}`;

const PHOTO = `
uniform sampler2D uPhoto;
uniform sampler2D uDepth;
uniform sampler2D uTrail;
uniform vec2 uGaze;
uniform vec2 uGrid;
uniform float uShown;
uniform float uPins;

void main() {
  vec4 wet = texture(uTrail, v);
  vec2 seen = v - wet.xy * 0.03;
  // Duas correções: sem elas, a borda de quem está na frente estica junto com o fundo.
  vec2 shift = uGaze * vec2(${SHIFT.join(", ")});
  float near = texture(uDepth, seen).r;
  near = texture(uDepth, seen + shift * (near - ${FOCUS})).r;
  near = texture(uDepth, seen + shift * (near - ${FOCUS})).r;
  vec2 at = seen + shift * (near - ${FOCUS});
  vec2 split = wet.xy * 0.009;
  vec3 photo = vec3(texture(uPhoto, at + split).r, texture(uPhoto, at).g, texture(uPhoto, at - split).b);

  vec2 cell = floor(v * uGrid);
  vec2 middle = (cell + 0.5) / uGrid;
  vec2 inner = abs(fract(v * uGrid) - 0.5) * 2.0;
  float seed = fract(sin(dot(cell, vec2(41.3, 289.1))) * 43758.5) - 0.5;
  float kept = 1.0 - smoothstep(0.3, 0.82, texture(uTrail, middle).z + seed * 0.26) * uPins;
  kept *= smoothstep(-0.02, 0.1, uShown * 1.32 - 0.12 - middle.y + seed * 0.07);
  float solid = (1.0 - smoothstep(kept * 1.1 - 0.05, kept * 1.1 + 0.05, max(inner.x, inner.y))) * step(0.03, kept);
  photo += vec3(0.0, 0.9, 0.6) * kept * (1.0 - kept) * 1.3;
  color = vec4(photo * solid, solid);
}`;

export interface Session {
  /** Endereço do mapa de profundidade. Sem ele a foto continua respondendo ao rastro, só não ganha volume. */
  depth?: string;
  /** Onde o ponteiro está na foto, de 0 a 1, e a força dele. */
  hand: Readonly<{ x: number; y: number; power: number }>;
  /** Quanto da foto já desceu por cima dos pinos, de 0 a 1. */
  shown: Readonly<{ by: number }>;
  signal: AbortSignal;
}

/** No celular a foto se desenha até 30 vezes por segundo: o olhar ali anda devagar, e a rolagem vem primeiro. */
const PACE = 30;

const approach = (from: number, to: number, seconds: number, rate: number) => from + (to - from) * (1 - Math.exp(-seconds * rate));

/** Põe a foto viva no lugar da imagem. Se a placa de vídeo não der conta, a imagem continua onde está. */
export async function develop(frame: HTMLElement, image: HTMLImageElement, { depth, hand, shown, signal }: Session) {
  const root = document.documentElement;
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, powerPreference: "low-power" });
  if (!gl || !(gl.getExtension("EXT_color_buffer_float") ?? gl.getExtension("EXT_color_buffer_half_float"))) return;
  const [trail, photo, picture] = await Promise.all([makeBrush(gl, TRAIL), makeBrush(gl, PHOTO), loadTexture(gl, sourceOf(image, image.clientWidth * sharpness()))]);
  const flat = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, flat);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([Math.round(FOCUS * 255), 0, 0, 255]));
  const map = depth ? await loadTexture(gl, depth).catch(() => flat) : flat;
  if (signal.aborted) return;

  // Duas folhas: uma guarda o rastro do quadro anterior enquanto a outra recebe o deste.
  const sheets = [0, 1].map(() => {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, PAPER.width, PAPER.height);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    const target = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { texture, target };
  });
  const bind = (unit: number, texture: WebGLTexture | null) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
  };

  const before = { x: hand.x, y: hand.y, shown: -1, width: 0 };
  const eye = { x: 0, y: 0 };
  const touch = !matchMedia(FINE).matches;
  const goal = touch ? { x: 0, y: 0 } : gaze;
  /** Onde o meio da foto mora na página. Só no toque. */
  let middle = 0;
  let wet = 0;
  let last = 0;

  function paint(now: number) {
    if (!gl || (touch && last && now - last < 1000 / PACE - 2)) return;
    const seconds = Math.min((now - (last || now - 8)) / 1000, 0.05);
    last = now;
    // De baixo para cima da tela, de -1 a 1.
    if (touch) goal.x = goal.y = Math.min(Math.max(1 - ((middle - page.y) / page.view) * 2, -1), 1);
    [eye.x, eye.y] = [approach(eye.x, goal.x, seconds, 5), approach(eye.y, goal.y, seconds, 5)];
    wet = Math.max(hand.power, wet * Math.exp(-seconds * 1.8));
    const { clientWidth: width, clientHeight: height } = frame;
    const calm = Math.abs(eye.x - goal.x) + Math.abs(eye.y - goal.y) < 0.002 && wet < 0.02;
    if (calm && before.shown === shown.by && before.width === width) return;
    [before.shown, before.width] = [shown.by, width];

    // O pincel só molha enquanto alguém aponta: sem força, ele muda de lugar sem deixar marca.
    const speed = [hand.x - before.x, hand.y - before.y].map((moved) => Math.min(Math.max(moved / seconds, -PUSH), PUSH));
    const [was, next] = sheets as [(typeof sheets)[0], (typeof sheets)[0]];
    trail.use();
    gl.bindFramebuffer(gl.FRAMEBUFFER, next.target);
    gl.viewport(0, 0, PAPER.width, PAPER.height);
    bind(0, was.texture);
    gl.uniform4f(trail.at("uStroke"), before.x, before.y, hand.x, hand.y);
    gl.uniform4f(trail.at("uHand"), speed[0]!, speed[1]!, hand.power, seconds);
    gl.uniform1f(trail.at("uRatio"), height / width);
    trail.draw();
    sheets.reverse();
    [before.x, before.y] = [hand.x, hand.y];

    photo.use();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    fitCanvas(gl, width, height);
    bind(0, picture);
    bind(1, map);
    bind(2, next.texture);
    gl.uniform1i(photo.at("uPhoto"), 0);
    gl.uniform1i(photo.at("uDepth"), 1);
    gl.uniform1i(photo.at("uTrail"), 2);
    gl.uniform2f(photo.at("uGaze"), eye.x, eye.y);
    gl.uniform2f(photo.at("uGrid"), COLUMNS, Math.round((COLUMNS * height) / width));
    gl.uniform1f(photo.at("uShown"), shown.by);
    // Sem a cena no ar não há pinos atrás: o rastro só arrasta, e não abre nada.
    gl.uniform1f(photo.at("uPins"), root.dataset.field === "live" ? 1 : 0);
    photo.draw();
    frame.dataset.developed = "";
  }

  let stop: (() => void) | undefined;
  const watcher = new IntersectionObserver(([entry]) => {
    stop?.();
    last = 0;
    if (entry) middle = entry.boundingClientRect.top + scrollY + entry.boundingClientRect.height / 2;
    stop = entry?.isIntersecting ? onFrame(paint) : undefined;
  });
  const end = () => {
    watcher.disconnect();
    stop?.();
    canvas.remove();
    delete frame.dataset.developed;
  };
  canvas.addEventListener("webglcontextlost", end, { signal });
  signal.addEventListener("abort", () => (end(), gl.getExtension("WEBGL_lose_context")?.loseContext()), { once: true });
  image.after(canvas);
  watcher.observe(frame);
}
