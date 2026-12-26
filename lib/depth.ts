import { onFrame } from "./frame";
import { gaze, watchGaze } from "./gaze";
import { signal } from "./system";
import { FINE } from "./use-media";

/*
 * Os planos da página. O fundo vivo é o mais distante; por cima dele vêm o conteúdo, o que flutua e, rente à câmera, os
 * pinos fora de foco. No HTML bastam atributos:
 *   data-plane="18"   a peça anda até 18 pixels contra o olhar. Quanto mais perto, maior o número.
 *   data-float="6"    e sobe e desce esses pixels, devagar, mesmo sem ninguém mexer.
 *   data-tilt="8"     a placa vira até 8 graus para quem a aponta ou a toca, com um brilho que segue o ponteiro.
 *   data-lean="4"     e até 4 graus acompanhando o olhar, de longe. No toque toda placa faz isso.
 *   data-tilts        apontar esta peça inclina a placa que está dentro dela.
 *   data-magnet       o botão é atraído pelo mouse.
 *   data-speed="1.5"  o pino do primeiro plano passa nessa velocidade da rolagem.
 */

/** Distância da câmera a uma placa, em pixels. */
const LENS = 900;
/** Quanto uma placa apertada afunda, em pixels. */
const SINK = 18;
/** No toque, a parte da inclinação que vem do olhar. O resto é do dedo. */
const AMBIENT = 0.5;
/** Na tela pequena os planos andam menos: a margem é estreita. */
const POCKET = 0.6;
/** De quão perto o botão sente o mouse, quanto do caminho ele percorre e o máximo que sai do lugar, em pixels. */
const MAGNET = { near: 74, pull: 0.24, most: 10 };
/** O primeiro plano dá a volta por fora da tela: é a folga acima e abaixo dela, em pixels. */
const OUTSIDE = 160;
/** Diferença, em pixels ou em centésimos de volta, que já não se vê. */
const SETTLED = 0.004;

const clamp = (value: number, most = 1) => Math.min(Math.max(value, -most), most);

/** Anda até o alvo com amortecimento exponencial: o mesmo gesto em tela de 60 ou de 120 quadros. */
class Ease {
  value = 0;
  constructor(private readonly rate: number) {}
  /** Devolve se ainda está andando. */
  to(goal: number, seconds: number) {
    const left = goal - this.value;
    if (Math.abs(left) < SETTLED) {
      this.value = goal;
      return left !== 0;
    }
    this.value += left * (1 - Math.exp(-seconds * this.rate));
    return true;
  }
}

interface Piece {
  node: HTMLElement;
  /** Fora da tela, ninguém gasta um quadro. */
  shown: boolean;
  /** Um passo. Devolve se a peça continua em movimento. */
  move: (seconds: number, now: number) => boolean;
  /** O que precisa ser lido da página, antes de qualquer peça escrever nela. */
  read?: () => void;
}

function plane(node: HTMLElement, touch: boolean): Piece {
  const depth = Number(node.dataset.plane) * (touch ? POCKET : 1);
  const float = Number(node.dataset.float ?? 0);
  // Quem está perto da câmera responde antes: a diferença de tempo separa os planos tanto quanto a de distância.
  const rate = 3 + Math.min(Math.abs(depth), 40) * 0.12;
  const [x, y] = [new Ease(rate), new Ease(rate)];
  let before = "";
  return {
    node,
    shown: false,
    move(seconds, now) {
      const busy = [x.to(gaze.x, seconds), y.to(gaze.y, seconds)].includes(true);
      const up = float ? Math.sin(now / 1500) * float : 0;
      const place = `${(-x.value * depth).toFixed(2)}px ${(-y.value * depth * 0.7 + up).toFixed(2)}px`;
      if (place !== before) node.style.translate = before = place;
      return busy || float > 0;
    },
  };
}

interface Plate extends Piece {
  /** Para onde a pessoa aponta dentro da placa, em pixels da tela, ou nulo quando ela saiu. */
  hand: { x: number; y: number } | null;
  pressed: boolean;
}

function plate(node: HTMLElement, touch: boolean): Plate {
  const most = Number(node.dataset.tilt);
  const lean = touch ? most * AMBIENT : Number(node.dataset.lean ?? 0);
  const [x, y, light, sink] = [new Ease(9), new Ease(9), new Ease(7), new Ease(16)];
  // Dentro de uma cena que já tem perspectiva, a câmera é a dela.
  const lens = node.parentElement && getComputedStyle(node.parentElement).transformStyle === "preserve-3d" ? "" : `perspective(${LENS}px) `;
  const sheen = node.querySelector<HTMLElement>(":scope > .sheen");
  const spots = sheen ? [...sheen.querySelectorAll<HTMLElement>("i")] : [];
  const at = { x: 0, y: 0 };
  const self: Plate = {
    node,
    shown: false,
    hand: null,
    pressed: false,
    read() {
      if (!self.hand) return;
      const box = node.getBoundingClientRect();
      const [px, py] = [((self.hand.x - box.left) / box.width) * 2 - 1, ((self.hand.y - box.top) / box.height) * 2 - 1];
      // A página rolou e levou a placa embora de baixo do mouse parado. O dedo, esse, continua mandando.
      if (!touch && Math.max(Math.abs(px), Math.abs(py)) > 1.06) self.hand = null;
      [at.x, at.y] = [clamp(px), clamp(py)];
    },
    move(seconds) {
      const { hand } = self;
      const share = hand ? 1 : lean / most;
      const goal = hand ? at : gaze;
      // Ao sair, a placa volta mais devagar do que chegou.
      const pace = hand ? seconds : seconds * 0.55;
      const busy = [
        x.to(goal.x * share, pace),
        y.to(goal.y * share, pace),
        light.to(hand ? 1 : touch ? 0.4 : 0, pace),
        sink.to(hand && self.pressed ? 1 : 0, seconds),
      ].includes(true);
      node.style.transform = `${lens}translateZ(${(-sink.value * SINK).toFixed(1)}px) rotateX(${(-y.value * most).toFixed(2)}deg) rotateY(${(x.value * most).toFixed(2)}deg)`;
      if (sheen) {
        sheen.style.opacity = light.value.toFixed(3);
        for (const spot of spots) spot.style.transform = `translate(${(x.value * 25).toFixed(2)}%, ${(y.value * 25).toFixed(2)}%)`;
      }
      return busy;
    },
  };
  return self;
}

/** Arredonda para centésimos de pixel, como vai para o CSS. */
const cents = (value: number) => Math.round(value * 100) / 100;

function magnet(node: HTMLElement, mouse: { x: number; y: number }): Piece {
  const [x, y, press] = [new Ease(8), new Ease(8), new Ease(26)];
  const goal = { x: 0, y: 0 };
  /** O que está escrito no botão agora. É isto que se desconta da medida, senão ele persegue o próprio arredondamento. */
  const at = { x: 0, y: 0 };
  return {
    node,
    shown: false,
    read() {
      const box = node.getBoundingClientRect();
      const [dx, dy] = [mouse.x - (box.left - at.x) - box.width / 2, mouse.y - (box.top - at.y) - box.height / 2];
      const near = Math.abs(dx) < box.width / 2 + MAGNET.near && Math.abs(dy) < box.height / 2 + MAGNET.near / 2;
      // Um botão largo anda menos para os lados: a borda dele já está longe do ponteiro.
      goal.x = near ? cents(clamp(dx * MAGNET.pull * (box.width > 240 ? 0.35 : 0.6), MAGNET.most)) : 0;
      goal.y = near ? cents(clamp(dy * MAGNET.pull, MAGNET.most)) : 0;
    },
    move(seconds) {
      const busy = [x.to(goal.x, seconds), y.to(goal.y, seconds), press.to(node.matches(":active") ? 1 : 0, seconds)].includes(true);
      const still = !busy && goal.x === 0 && goal.y === 0;
      [at.x, at.y] = [cents(x.value), cents(y.value)];
      node.toggleAttribute("data-pulled", !still);
      node.style.transform = still ? "" : `translate3d(${at.x}px, ${at.y}px, 0) scale(${(1 - press.value * 0.03).toFixed(3)})`;
      return busy;
    },
  };
}

/** Um pino rente à câmera: passa mais depressa que a página e, ao sair por um lado, volta pelo outro. */
function passer(node: HTMLElement): Piece {
  const speed = Number(node.dataset.speed);
  const start = Number(node.dataset.start);
  const depth = 16 * speed;
  const [x, y] = [new Ease(8), new Ease(8)];
  let before = NaN;
  return {
    node,
    shown: true,
    move(seconds) {
      const busy = [x.to(gaze.x, seconds), y.to(gaze.y, seconds)].includes(true);
      const lap = innerHeight + OUTSIDE * 2;
      const top = ((((start * lap - scrollY * speed) % lap) + lap) % lap) - OUTSIDE - y.value * depth;
      const moved = top !== before;
      before = top;
      if (moved || busy) node.style.transform = `translate3d(${(-x.value * depth).toFixed(1)}px, ${top.toFixed(1)}px, 0) rotate(${(scrollY * speed * 0.02 + start * 90).toFixed(1)}deg)`;
      return busy || moved;
    },
  };
}

/** Liga os planos da página. Devolve como desfazer. */
export function deepen() {
  const touch = !matchMedia(FINE).matches;
  const root = document.documentElement;
  const ended = new AbortController();
  const listen = { signal: ended.signal, passive: true } as const;
  const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];

  const mouse = { x: -1e4, y: -1e4 };
  const plates = new Map(all("[data-tilt]").map((node) => [node as Element, plate(node, touch)]));
  const pieces: Piece[] = [...all("[data-plane]").map((node) => plane(node, touch)), ...plates.values(), ...(touch ? [] : all("[data-magnet]").map((node) => magnet(node, mouse))), ...all("[data-speed]").map(passer)];
  const byNode = new Map<Element, Piece>(pieces.map((piece) => [piece.node, piece]));

  let stop: (() => void) | undefined;
  let last = 0;
  const wake = () => {
    last = 0;
    stop ??= onFrame(paint);
  };
  function paint(now: number) {
    const seconds = Math.min((now - (last || now - 8)) / 1000, 0.05);
    last = now;
    for (const piece of pieces) if (piece.shown) piece.read?.();
    let busy = false;
    for (const piece of pieces) if (piece.shown) busy = piece.move(seconds, now) || busy;
    if (busy || touch) return;
    stop?.();
    stop = undefined;
  }
  const nudge = () => !stop && wake();

  const watcher = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        const piece = byNode.get(target);
        if (!piece || target.matches("[data-speed]")) continue;
        piece.shown = isIntersecting;
      }
      nudge();
    },
    { rootMargin: "8% 0px" },
  );
  for (const { node } of pieces) watcher.observe(node);

  const release = watchGaze(nudge);
  addEventListener("scroll", nudge, listen);

  /* ---------- Quem a mão está tocando ---------- */

  let held: Plate | undefined;
  const hold = (target: EventTarget | null, x: number, y: number) => {
    const node = target instanceof Element ? target.closest("[data-tilt], [data-tilts]") : null;
    const next = node ? plates.get(node.matches("[data-tilts]") ? node.querySelector("[data-tilt]")! : node) : undefined;
    if (held && held !== next) held.hand = null;
    held = next;
    if (held) held.hand = { x, y };
    nudge();
  };
  const drop = () => {
    if (!held) return;
    held.hand = null;
    held.pressed = false;
    held = undefined;
    nudge();
  };
  if (touch) {
    const follow = (event: TouchEvent) => {
      const finger = event.touches[0];
      if (finger) hold(event.target, finger.clientX, finger.clientY);
      if (held) held.pressed = event.type === "touchstart";
    };
    addEventListener("touchstart", follow, listen);
    addEventListener("touchmove", follow, listen);
    addEventListener("touchend", drop, listen);
    addEventListener("touchcancel", drop, listen);
  } else {
    addEventListener(
      "pointermove",
      (event) => {
        if (event.pointerType === "touch") return;
        [mouse.x, mouse.y] = [event.clientX, event.clientY];
        hold(event.target, event.clientX, event.clientY);
      },
      listen,
    );
    // A rolagem também põe outra placa debaixo do mouse parado.
    addEventListener("pointerover", (event) => event.pointerType === "mouse" && hold(event.target, event.clientX, event.clientY), listen);
    addEventListener("pointerdown", () => held && ((held.pressed = true), nudge()), listen);
    addEventListener("pointerup", () => held && ((held.pressed = false), nudge()), listen);
    root.addEventListener("pointerleave", () => ((mouse.x = mouse.y = -1e4), drop(), nudge()), listen);
  }

  /* ---------- O plano de cima ---------- */

  // Uma janela que abre por cima da página manda o fundo para longe: ele recua e sai de foco.
  document.addEventListener(
    "toggle",
    (event) => {
      if (event.target instanceof Element && event.target.matches("dialog, [popover]")) signal("veil", (event as ToggleEvent).newState === "open" ? 1 : 0);
    },
    { ...listen, capture: true },
  );

  root.dataset.planes = touch ? "toque" : "mouse";
  wake();
  return () => {
    ended.abort();
    release();
    watcher.disconnect();
    stop?.();
    delete root.dataset.planes;
    signal("veil", 0);
    for (const { node } of pieces) {
      node.style.removeProperty("translate");
      node.style.removeProperty("transform");
      node.removeAttribute("data-pulled");
    }
  };
}
