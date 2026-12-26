import { onFrame } from "@/lib/frame";
import { gaze } from "@/lib/gaze";
import { onRoute, survey } from "@/lib/route";
import { countLit, onSignal, trackers } from "@/lib/system";
import { createField, type FieldState } from "./engine";
import type { QuietBox } from "./quiet";
import { type Anchor, type SceneName, scenes, type View } from "./scenes";

export interface DirectorOptions {
  canvas: HTMLCanvasElement;
  pins: number;
  tall: boolean;
  touch: boolean;
  /** Primeiro quadro na tela. */
  onLive: () => void;
  onLost: () => void;
}

/** A troca começa quando o topo da próxima seção entra na tela e termina quando ele chega perto do alto. */
const ENTER = 0.94;
const SPAN = 0.74;
/** Salto maior que isto, em seções, não passa pelas do meio: os pinos vão direto para o destino. */
const FAR = 1.35;
const LEAP_SECONDS = 1;
/** Acima desta velocidade, em telas por segundo, o fundo espera a rolagem chegar antes de se reorganizar. */
const FAST = 1.6;
/** Sem toque nem rolagem por este tempo, o celular passa a gastar metade. */
const REST = 7000;
const LOW_BATTERY = 0.2;

/** Altura do menu, em pixels, com uma folga. */
const MENU = 64;

const NOWHERE = new Float32Array();

const clamp = (value: number) => Math.min(Math.max(value, 0), 1);
const follow = (value: number, target: number, seconds: number, rate: number) => value + (target - value) * (1 - Math.exp(-seconds * rate));

/** Um trecho da página com uma cena. Quase sempre é uma seção inteira; a trajetória tem duas. */
interface Place {
  top: number;
  height: number;
  scene: SceneName;
  /** Onde a troca para esta cena começa, e quanto da tela ela leva. */
  enter: number;
  span: number;
  /** A peça que conduz a cena: a demonstração, a linha do tempo. */
  lead: { top: number; height: number } | null;
  /** A moldura da formação, quando a página reserva uma. */
  frame: Element | null;
}

interface Battery extends EventTarget {
  level: number;
  charging: boolean;
}

const CONTROLS = "a, button, input, label, select, summary, dialog, [role=tab], [data-hold]";

/** Lê a página a cada quadro e conta ao fundo onde a rolagem está, o que há para ler na tela e o que foi tocado. */
export function direct({ canvas, pins, tall, touch, onLive, onLost }: DirectorOptions) {
  const engine = createField({ canvas, pins, tall, touch, onLost });
  if (!engine) return null;
  engine.resize();

  const ended = new AbortController();
  const listen = { signal: ended.signal, passive: true } as const;

  /* ---------- Caminho ---------- */

  let places: Place[] = [];
  const quiet = new Map<Element, number>();
  const visible = new Set<Element>();
  const watcher = new IntersectionObserver(
    (entries) => entries.forEach(({ target, isIntersecting }) => visible[isIntersecting ? "add" : "delete"](target)),
    { rootMargin: "12% 0px" },
  );

  const measure = (element: Element) => {
    const { top, height } = element.getBoundingClientRect();
    return { top: top + scrollY, height };
  };
  let photo: HTMLImageElement | null = null;

  const release = onRoute(() => {
    places = [...document.querySelectorAll<HTMLElement>("main[data-scene], main [data-scene]")].flatMap((element) => {
      const scene = element.dataset.scene!;
      if (!(scene in scenes)) return [];
      // Em pé, uma seção curta divide a tela com a seguinte: cada uma pode pedir a passagem no lugar dela.
      const [enter, span] = (tall && element.dataset.pass?.split(" ").map(Number)) || [];
      const lead = element.matches("[data-lead]") ? element : element.querySelector("[data-lead]");
      return [
        {
          ...measure(element),
          scene: scene as SceneName,
          enter: enter ?? ENTER,
          span: span ?? SPAN,
          lead: lead ? measure(lead) : null,
          frame: element.querySelector(tall ? '[data-anchor]:not([data-anchor="larga"])' : "[data-anchor]"),
        },
      ];
    });
    const found = document.querySelector<HTMLImageElement>("img[data-pins]");
    if (found && found !== photo) {
      photo = found;
      const read = () => void engine.photo(found).catch(() => {});
      if (found.complete && found.naturalWidth) read();
      else found.addEventListener("load", read, { once: true, signal: ended.signal });
    }
    const texts = document.querySelectorAll<HTMLElement>("[data-quiet]");
    const present = new Set<Element>(texts);
    for (const text of quiet.keys()) {
      if (present.has(text)) continue;
      watcher.unobserve(text);
      quiet.delete(text);
      visible.delete(text);
    }
    for (const text of texts) {
      if (!quiet.has(text)) watcher.observe(text);
      quiet.set(text, Number(text.dataset.quiet) || 0.94);
    }
  });

  /** Posição na sequência de cenas: 2,4 é 40% da passagem da terceira para a quarta. */
  function locate(y: number, view: number) {
    const past = (place: Place) => (y + view * place.enter - place.top) / (view * place.span);
    const index = places.findLastIndex((place) => past(place) >= 0);
    return index <= 0 ? 0 : index - 1 + clamp(past(places[index]!));
  }

  function viewOf(place: Place, y: number, view: number): View {
    const { top, height, lead } = place;
    const at = clamp((y + view * 0.5 - top) / height);
    if (!lead) return { at, open: 0, read: at };
    const enter = clamp((y + view * 0.8 - lead.top) / (view * 0.5));
    const leave = clamp((y + view * 0.42 - lead.top - lead.height) / (view * 0.4));
    const open = enter * (1 - leave);
    return { at, open, read: clamp((y + view * 0.62 - lead.top) / lead.height), anchor: open > 0 ? anchorOf(place.frame, view) : null };
  }

  function anchorOf(frame: Element | null, view: number): Anchor | null {
    const box = frame?.getBoundingClientRect();
    if (!box?.width) return null;
    // Uma moldura solta sobe com a página: ao passar pelo menu ela larga a formação, que cresce de volta para trás da leitura.
    const hold = frame?.getAttribute("data-anchor") === "solta" ? clamp((box.bottom + box.height * 0.8 - MENU) / (box.height * 1.8)) : undefined;
    return { x: ((box.left + box.width / 2) / innerWidth) * 2 - 1, y: 1 - ((box.top + box.height / 2) / view) * 2, size: Math.min(box.width, box.height) / view, width: box.width / innerWidth, hold };
  }

  /* ---------- Quadro ---------- */

  let place = -1;
  let leap: { from: number; to: number; t: number } | null = null;
  let last = 0;
  let lastY = scrollY;
  let rush = 0;
  let touchedAt = performance.now();
  let live = false;
  let countedAt = 0;
  let low = false;

  const stop = onFrame((now) => {
    const seconds = Math.min((now - (last || now)) / 1000, 0.05);
    last = now;
    const view = innerHeight;
    const y = scrollY;
    const speed = seconds > 0 ? (y - lastY) / view / seconds : 0;
    if (y !== lastY) touchedAt = now;
    lastY = y;
    rush = follow(rush, Math.min(Math.max(speed / 4, -1), 1), seconds, 7);

    const goal = locate(y, view);
    if (place < 0) place = goal;
    if (leap) {
      leap.t += seconds / LEAP_SECONDS;
      if (leap.t >= 1) {
        place = leap.to;
        leap = null;
      }
    } else if (Math.abs(goal - place) > FAR) {
      if (Math.abs(speed) < FAST) leap = { from: Math.round(place), to: Math.round(goal), t: 0 };
      else place = follow(place, Math.round(place), seconds, 9);
    } else place = follow(place, goal, seconds, 11);

    const boxes: QuietBox[] = [];
    for (const text of visible) {
      const { left, top, right, bottom } = text.getBoundingClientRect();
      boxes.push({ left, top, right, bottom, strength: quiet.get(text)! });
    }

    engine.save(low || (touch && now - touchedAt > REST));
    const shot = pair();
    // No toque a câmera segue o mesmo olhar que move os planos da página: o dedo, o aparelho ou o vaivém.
    if (touch) engine.look(gaze.x, -gaze.y);
    const drawn = engine.frame(now, { ...shot, rush, quiet: boxes, scroll: y });
    for (const tracker of trackers) {
      const { from, to, mix: turn, views } = shot;
      const share = to === tracker.scene ? turn * views[1].open : from === tracker.scene ? (1 - turn) * views[0].open : 0;
      tracker.paint(share > 0 ? engine.project(tracker.scene, tracker.points) : NOWHERE, live ? share : 0);
    }
    if (drawn && !live) {
      live = true;
      onLive();
      engine.boot(y > view * 0.6);
      warm();
    }
    if (live && y < view && now - countedAt > 120) {
      countedAt = now;
      countLit(engine.lit());
    }

    function pair(): Pick<FieldState, "from" | "to" | "mix" | "views"> {
      const only: View = { at: 0, open: 0, read: 0 };
      if (places.length === 0) return { from: "opening", to: "opening", mix: 0, views: [only, only] };
      const end = places.length - 1;
      const from = leap ? leap.from : Math.min(Math.floor(place), Math.max(end - 1, 0));
      const to = leap ? leap.to : Math.min(from + 1, end);
      const [a, b] = [places[Math.min(from, end)]!, places[Math.min(to, end)]!];
      return { from: a.scene, to: b.scene, mix: leap ? leap.t : clamp(place - from), views: [viewOf(a, y, view), viewOf(b, y, view)] };
    }
  });

  /** O resto da página é preparado aos poucos, só com o navegador ocioso. */
  function warm() {
    const idle = "requestIdleCallback" in window ? (run: () => void) => requestIdleCallback(run, { timeout: 400 }) : (run: () => void) => setTimeout(run, 60);
    const next = () => {
      if (ended.signal.aborted || !engine) return;
      if (engine.prepare(places.map(({ scene }) => scene))) idle(next);
    };
    idle(next);
  }

  /* ---------- Gestos ---------- */

  const onControl = (target: EventTarget | null) => target instanceof Element && target.closest(CONTROLS) !== null;
  if (touch) {
    const move = (event: TouchEvent) => {
      const finger = event.touches[0];
      if (!finger) return;
      touchedAt = performance.now();
      engine.pointer(finger.clientX, finger.clientY, event.type === "touchstart" && !onControl(event.target));
    };
    addEventListener("touchstart", move, listen);
    addEventListener("touchmove", move, listen);
    for (const type of ["touchend", "touchcancel"] as const) addEventListener(type, () => engine.leave(), listen);
  } else {
    addEventListener("pointermove", (event) => engine.pointer(event.clientX, event.clientY, false), listen);
    addEventListener("pointerdown", (event) => engine.pointer(event.clientX, event.clientY, !onControl(event.target)), listen);
    document.documentElement.addEventListener("pointerleave", () => engine.leave(), listen);
  }
  addEventListener("resize", () => engine.resize(), listen);

  const { getBattery } = navigator as Navigator & { getBattery?: () => Promise<Battery> };
  void getBattery?.call(navigator).then((battery) => {
    const check = () => (low = !battery.charging && battery.level < LOW_BATTERY);
    check();
    battery.addEventListener("levelchange", check, listen);
    battery.addEventListener("chargingchange", check, listen);
  });

  const deaf = onSignal((name, value) => engine.signal(name, value));

  return {
    survey,
    stats: () => engine.stats(),
    stop() {
      ended.abort();
      stop();
      release();
      deaf();
      watcher.disconnect();
      engine.destroy();
    },
  };
}
