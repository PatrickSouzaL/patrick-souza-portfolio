import { onFrame } from "./frame";
import { type Brush, fitCanvas, loadTexture, makeBrush, sourceOf } from "./gl";
import { FINE } from "./use-media";
import { savesData, whenIdle } from "./when-idle";

/*
 * A óptica das imagens. No HTML basta um atributo em volta da imagem:
 *   data-lens="lupa"   uma lente incha debaixo do ponteiro e amplia o que está ali, e o clique solta uma onda.
 *   data-lens="onda"   só as ondas, que nascem onde o ponteiro entra e por onde ele passa.
 * Nas duas a cor se separa onde a luz dobra mais: na borda da lente e na crista da onda. Há uma tela só para a página
 * toda, que muda de moldura: ela entra quando alguém aponta uma imagem e sai quando a última onda se desfaz.
 */

/** Quanto a lente amplia, e até que fração do raio o aumento é constante, para dar para ler. */
const GAIN = 1.75;
const FLAT = 0.64;
/** Raio da lente: fração da largura da imagem, com um mínimo e um máximo em pixels. */
const RADIUS = { share: 0.15, least: 76, most: 136 };
/** No toque a lente sobe, para o dedo não ficar na frente dela, e espera um pouco antes de sumir. */
const THUMB = { above: 92, linger: 650 };
/** Quantas ondas cabem ao mesmo tempo, quanto cada uma vive, em segundos, e a distância percorrida que solta outra. */
const WAVES = 4;
const LIFE = 1.25;
const STRIDE = 84;
/** Pixels por segundo da frente da onda. */
const PACE = 430;

const FRAGMENT = `
uniform sampler2D uImage;
uniform vec2 uSize;            // a moldura, em pixels da página
uniform vec4 uCrop;            // onde a imagem está na moldura: x, y, largura e altura
uniform vec4 uBack;            // a cor do painel atrás dela, e a opacidade que a página dá à imagem
uniform vec4 uLens;            // centro, raio e força
uniform vec4 uWave[${WAVES}];  // origem, idade em segundos e força

vec4 image(vec2 at) { return texture(uImage, (at - uCrop.xy) / uCrop.zw); }

void main() {
  vec2 p = v * uSize;
  vec2 at = p;
  vec2 split = vec2(0.0);
  float glow = 0.0;

  for (int i = 0; i < ${WAVES}; i += 1) {
    if (uWave[i].w <= 0.0) continue;
    vec2 away = p - uWave[i].xy;
    float far = max(length(away), 0.001);
    float age = uWave[i].z;
    float off = (far - age * ${PACE}.0) / (20.0 + age * 26.0);
    float crest = exp(-off * off) * uWave[i].w * pow(1.0 - age / ${LIFE}, 1.6) * smoothstep(0.0, 26.0, far);
    vec2 way = away / far;
    at -= way * sin(off * 2.4) * crest * 11.0;
    split += way * crest * 5.0;
    glow += crest * smoothstep(0.2, 1.0, cos(off * 2.4)) * 0.16;
  }

  vec2 d = p - uLens.xy;
  float r = length(d) / uLens.z;
  float inside = 1.0 - smoothstep(1.0 - 1.4 / uLens.z, 1.0, r);
  float bend = smoothstep(${FLAT}, 1.0, r);
  if (r < 1.0) {
    at = uLens.xy + (at - uLens.xy) * mix(1.0, mix(1.0 / ${GAIN}, 1.0, bend * bend), uLens.w);
    split += d / uLens.z * bend * (1.0 - bend * 0.5) * 9.0 * uLens.w;
  }

  vec4 mid = image(at);
  vec4 shade = vec4(image(at - split).r, mid.g, image(at + split).b, mid.a);
  // A crista leva a cor até onde a imagem já acabou: lá vale a maior das três coberturas.
  shade.a = max(mid.a, max(shade.r, shade.b));
  shade.rgb += glow * shade.a;
  shade *= uBack.a;
  shade += vec4(uBack.rgb, 1.0) * step(uBack.a, 0.999) * (1.0 - shade.a);

  // O vidro: uma sombra curta embaixo, um fio escuro e um de luz na borda, e um reflexo do lado de cima.
  float under = (1.0 - smoothstep(0.92, 1.2, length(d - vec2(0.0, uLens.z * 0.08)) / uLens.z)) * (1.0 - inside);
  shade.rgb *= 1.0 - under * 0.4 * uLens.w;
  float side = 0.5 - 0.5 * dot(normalize(d + 0.0001), normalize(vec2(0.55, 0.83)));
  shade.rgb *= 1.0 - inside * smoothstep(0.86, 1.0, r) * (0.42 - side * 0.3) * uLens.w;
  float rim = inside * smoothstep(1.0 - 4.0 / uLens.z, 1.0 - 2.4 / uLens.z, r);
  shade.rgb = mix(shade.rgb, vec3(0.945, 0.961, 0.953), rim * (0.25 + 0.75 * side) * uLens.w);
  color = shade;
}`;

const approach = (from: number, to: number, seconds: number, rate: number) => from + (to - from) * (1 - Math.exp(-seconds * rate));

interface Wave {
  x: number;
  y: number;
  born: number;
  power: number;
}

/** Liga a óptica das imagens da página. Devolve como desfazer. */
export function polish() {
  const hosts = [...document.querySelectorAll<HTMLElement>("[data-lens]")];
  if (hosts.length === 0 || savesData()) return () => {};
  const touch = !matchMedia(FINE).matches;
  const ended = new AbortController();
  const listen = { signal: ended.signal, passive: true } as const;

  const canvas = document.createElement("canvas");
  canvas.className = "lens";
  canvas.setAttribute("aria-hidden", "true");
  let gl: WebGL2RenderingContext | null = null;
  let brush: Brush | undefined;
  let broken = false;
  const pictures = new Map<HTMLElement, WebGLTexture>();
  const pending = new Set<HTMLElement>();

  let host: HTMLElement | undefined;
  /** O ponteiro na moldura da vez, em pixels dela, e se ele ainda está lá. */
  const hand = { x: 0, y: 0, in: false };
  const lens = { x: 0, y: 0, power: 0, radius: 0 };
  const waves: Wave[] = [];
  let dropped = { x: 0, y: 0 };
  let crop: [number, number, number, number] = [0, 0, 1, 1];
  let back: [number, number, number, number] = [0, 0, 0, 1];
  let size = { width: 1, height: 1 };
  let stop: (() => void) | undefined;
  let last = 0;
  let leaving: ReturnType<typeof setTimeout> | undefined;

  /* ---------- Preparo: a uma tela de distância, com o navegador ocioso ---------- */

  async function prepare(node: HTMLElement) {
    const image = node.querySelector("img");
    if (!image || broken || pictures.has(node) || pending.has(node)) return;
    pending.add(node);
    try {
      gl ??= canvas.getContext("webgl2", { alpha: true, antialias: false, powerPreference: "low-power" });
      if (!gl) throw new Error("sem WebGL2");
      brush ??= await makeBrush(gl, FRAGMENT);
      const wide = node.dataset.lens === "lupa" ? Number(image.getAttribute("width")) : image.clientWidth * 2;
      pictures.set(node, await loadTexture(gl, sourceOf(image, wide)));
      if (hand.in && host === undefined && node.matches(":hover")) enter(node);
    } catch {
      // Sem placa de vídeo ou sem a imagem maior, fica a imagem da página, inteira.
      broken = gl === null || gl.isContextLost();
    } finally {
      pending.delete(node);
    }
  }
  const watcher = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        watcher.unobserve(target);
        whenIdle(() => void prepare(target as HTMLElement), ended.signal);
      }
    },
    { rootMargin: "80% 0px" },
  );
  for (const node of hosts) watcher.observe(node);
  canvas.addEventListener("webglcontextlost", () => {
    broken = true;
    leave();
  });

  /* ---------- A moldura da vez ---------- */

  function measure(node: HTMLElement) {
    const image = node.querySelector("img")!;
    const style = getComputedStyle(image);
    const { e, f } = new DOMMatrix(style.transform);
    size = { width: node.clientWidth, height: node.clientHeight };
    crop = [image.offsetLeft + e, image.offsetTop + f, image.offsetWidth, image.offsetHeight];
    // A página deixa a captura um pouco transparente por cima do painel: a cópia sai com a mesma luz.
    if (node.dataset.through === undefined) {
      const [red = 0, green = 0, blue = 0] = (getComputedStyle(node).backgroundColor.match(/[\d.]+/g) ?? []).map(Number);
      back = [red / 255, green / 255, blue / 255, Number(style.opacity)];
    }
    lens.radius = Math.min(Math.max(size.width * RADIUS.share, RADIUS.least), RADIUS.most);
  }

  function enter(node: HTMLElement) {
    if (!pictures.has(node)) return void prepare(node);
    clearTimeout(leaving);
    if (host !== node) {
      leave();
      host = node;
      measure(node);
      [lens.x, lens.y] = [hand.x, hand.y];
      node.querySelector("img")!.after(canvas);
      drop(1);
    }
    wake();
  }

  function leave() {
    stop?.();
    stop = undefined;
    canvas.remove();
    if (host) delete host.dataset.through;
    host = undefined;
    waves.length = 0;
    lens.power = 0;
  }

  function drop(power: number) {
    dropped = { x: hand.x, y: hand.y };
    waves.push({ x: hand.x, y: hand.y, born: performance.now(), power });
    if (waves.length > WAVES) waves.shift();
  }

  function wake() {
    if (stop) return;
    last = 0;
    stop = onFrame(paint);
  }

  function paint(now: number) {
    if (!host || !gl || !brush) return;
    const seconds = Math.min((now - (last || now - 8)) / 1000, 0.05);
    last = now;
    const loupe = host.dataset.lens === "lupa" && hand.in;
    lens.x = approach(lens.x, hand.x, seconds, 18);
    lens.y = approach(lens.y, hand.y - (touch ? THUMB.above : 0), seconds, 18);
    lens.power = approach(lens.power, loupe ? 1 : 0, seconds, loupe ? 9 : 11);
    while (waves[0] && (now - waves[0].born) / 1000 >= LIFE) waves.shift();

    fitCanvas(gl, size.width, size.height);
    brush.use();
    gl.bindTexture(gl.TEXTURE_2D, pictures.get(host)!);
    gl.uniform2f(brush.at("uSize"), size.width, size.height);
    gl.uniform4f(brush.at("uCrop"), ...crop);
    gl.uniform4f(brush.at("uBack"), ...back);
    gl.uniform4f(brush.at("uLens"), lens.x, lens.y, Math.max(lens.radius * (0.55 + 0.45 * lens.power), 1), lens.power);
    const list = new Float32Array(WAVES * 4);
    waves.forEach((wave, index) => list.set([wave.x, wave.y, (now - wave.born) / 1000, wave.power], index * 4));
    gl.uniform4fv(brush.at("uWave"), list);
    brush.draw();
    // A imagem da página só se apaga depois de a cópia dela estar desenhada.
    host.dataset.through = "";

    if (waves.length > 0) return;
    if (!hand.in && lens.power < 0.01) return leave();
    // Mouse parado em cima da lente: o último quadro fica na tela, e ninguém redesenha. Enquanto ela abre ou fecha, segue desenhando.
    if (Math.hypot(lens.x - hand.x, lens.y - hand.y + (touch ? THUMB.above : 0)) > 0.05 || Math.abs((loupe ? 1 : 0) - lens.power) > 0.004) return;
    stop?.();
    stop = undefined;
  }

  /* ---------- A mão ---------- */

  function point(node: HTMLElement, x: number, y: number) {
    const box = node.getBoundingClientRect();
    hand.x = ((x - box.left) / box.width) * node.clientWidth;
    hand.y = ((y - box.top) / box.height) * node.clientHeight;
    hand.in = true;
    enter(node);
    if (host === node && node.dataset.lens === "onda" && Math.hypot(hand.x - dropped.x, hand.y - dropped.y) > STRIDE) drop(0.7);
  }
  const release = () => {
    hand.in = false;
    if (host) wake();
  };
  const hostOf = (target: EventTarget | null) => (target instanceof Element ? target.closest<HTMLElement>("[data-lens]") : null);

  if (touch) {
    const follow = (event: TouchEvent) => {
      const node = hostOf(event.target);
      const finger = event.touches[0];
      if (!node || !finger) return;
      clearTimeout(leaving);
      point(node, finger.clientX, finger.clientY);
      if (event.type === "touchstart" && host === node && waves.length === 0) drop(1);
    };
    const lift = () => {
      clearTimeout(leaving);
      if (hand.in) leaving = setTimeout(release, THUMB.linger);
    };
    addEventListener("touchstart", follow, listen);
    addEventListener("touchmove", follow, listen);
    addEventListener("touchend", lift, listen);
    addEventListener("touchcancel", lift, listen);
  } else {
    addEventListener(
      "pointermove",
      (event) => {
        if (event.pointerType === "touch") return;
        const node = hostOf(event.target);
        if (node) point(node, event.clientX, event.clientY);
        else if (hand.in) release();
      },
      listen,
    );
    // A página rolou debaixo do mouse parado.
    addEventListener("pointerover", (event) => event.pointerType === "mouse" && hand.in && !hostOf(event.target) && release(), listen);
    addEventListener("pointerdown", (event) => hostOf(event.target) === host && host && (drop(1), wake()), listen);
    document.documentElement.addEventListener("pointerleave", release, listen);
  }
  addEventListener("resize", () => host && measure(host), listen);

  return () => {
    ended.abort();
    watcher.disconnect();
    clearTimeout(leaving);
    leave();
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  };
}
