import { onFrame, page } from "@/lib/frame";
import { onRoute, survey } from "@/lib/route";
import { lean } from "@/lib/sensor";
import { countLit, onSignal, trackers } from "@/lib/system";
import { createField, type FieldSignals, type FieldState } from "./engine";
import { chartPage, followPage } from "./reading";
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
/** No toque, por quanto tempo depois do último movimento o fundo ainda corre solto, e quanto esperar para medir de novo. */
const BUSY = 260;
const SETTLE = 240;
/**
 * O caminho da onda de testes no celular: quanto de rolagem dura uma volta, em telas, e em que ponto dela a onda está em
 * um lugar certo da página. Na abertura é o alto: ela já sai do meio do relevo, logo acima do texto, que é a parte à vista,
 * e o primeiro movimento do dedo a acende. No contato é o fim: a frente entra com a faixa de relevo que aparece embaixo dos
 * canais, e sobe por ela até a página acabar.
 */
const WAVE = { opening: { lap: 0.55, at: 0.3 }, contact: { lap: 0.83, at: 0.5 } };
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
  /** Onde a onda do relevo começa na página, e quanto de rolagem ela leva. Só no toque, e só onde há relevo. */
  wave: { from: number; span: number } | null;
}

interface Battery extends EventTarget {
  level: number;
  charging: boolean;
}

const CONTROLS = "a, button, input, label, select, summary, dialog, [role=tab], [data-hold]";

/**
 * Lê a página a cada quadro e conta ao fundo onde a rolagem está, o que há para ler na tela e o que o mouse tocou. No toque
 * o fundo não ouve o dedo: quem mexe nele é a rolagem, e a página fica livre para correr.
 */
export function direct({ canvas, pins, tall, touch, onLive, onLost }: DirectorOptions) {
  const engine = createField({ canvas, pins, tall, touch, onLost });
  if (!engine) return null;
  engine.resize();

  const ended = new AbortController();
  const listen = { signal: ended.signal, passive: true } as const;

  /* ---------- Caminho ---------- */

  let places: Place[] = [];
  const reader = touch ? chartPage() : followPage();

  const measure = (element: Element) => {
    const { top, height } = element.getBoundingClientRect();
    return { top: top + scrollY, height };
  };
  /** Onde estão os textos e as molduras. */
  const chart = () => reader.survey(places.flatMap(({ frame }) => frame ?? []));
  let photo: HTMLImageElement | null = null;

  const release = onRoute(() => {
    places = [...document.querySelectorAll<HTMLElement>("main[data-scene], main [data-scene]")].flatMap((element) => {
      const scene = element.dataset.scene!;
      if (!(scene in scenes)) return [];
      // Em pé, uma seção curta divide a tela com a seguinte: cada uma pode pedir a passagem no lugar dela.
      const [enter, span] = (tall && element.dataset.pass?.split(" ").map(Number)) || [];
      const lead = element.matches("[data-lead]") ? element : element.querySelector("[data-lead]");
      const box = measure(element);
      return [
        {
          ...box,
          wave: touch && scenes[scene as SceneName].kind === "terrain" ? waveOf(box.top) : null,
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
    chart();
  });

  function waveOf(top: number) {
    const first = top < innerHeight / 2;
    const { lap, at } = first ? WAVE.opening : WAVE.contact;
    const span = innerHeight * lap;
    return { from: (first ? top : document.documentElement.scrollHeight - innerHeight) - span * at, span };
  }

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
    const box = frame && reader.frame(frame);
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
  /** O último acontecimento da página, fora a rolagem: uma zona que cai, uma nota nova. */
  let stirredAt = 0;
  /** No toque, algo pode ter mudado de lugar sem a página mudar de tamanho: mede de novo quando ela parar. */
  let stale = false;
  let live = false;
  let countedAt = 0;
  let low = false;

  const stop = onFrame((now) => {
    const seconds = Math.min((now - (last || now)) / 1000, 0.05);
    last = now;
    const { y, view } = page;
    const speed = seconds > 0 ? (y - lastY) / view / seconds : 0;
    if (y !== lastY) {
      touchedAt = now;
      stale = true;
    } else if (touch && stale && now - touchedAt > SETTLE) {
      stale = false;
      chart();
    }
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

    engine.save(low || (touch && now - touchedAt > REST));
    const shot = pair();
    if (touch) {
      const relief = places[Math.round(place)]?.wave;
      // Cada volta começa e acaba com a onda fora do relevo: recomeçar não dá salto.
      if (relief) engine.sweep((((y - relief.from) / relief.span) % 1 + 1) % 1, speed);
      else engine.sweep(0, 0);
      engine.lean(lean.x, lean.y);
    }
    const busy = leap !== null || now - Math.max(touchedAt, stirredAt) < BUSY || lean.x !== 0 || lean.y !== 0;
    const result = engine.frame(now, { ...shot, rush, quiet: reader.boxes(), scroll: y, busy });
    // Os rótulos andam com a cena: sem quadro novo, não há lugar novo para eles.
    if (result !== "skip") {
      for (const tracker of trackers) {
        const { from, to, mix: turn, views } = shot;
        const share = to === tracker.scene ? turn * views[1].open : from === tracker.scene ? (1 - turn) * views[0].open : 0;
        tracker.paint(share > 0 ? engine.project(tracker.scene, tracker.points) : NOWHERE, live ? share : 0);
      }
    }
    if (result === "drawn" && !live) {
      live = true;
      onLive();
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
  // Um toque pode trocar o texto de lugar sem mudar a altura da página: a máscara de leitura confere depois.
  if (touch) addEventListener("click", () => ((touchedAt = performance.now()), (stale = true)), listen);
  else {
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

  const deaf = onSignal((name, value) => {
    // A rede do grafo fala a cada quadro, e isso não é um acontecimento.
    if (name !== ("nodes" satisfies keyof FieldSignals)) stirredAt = performance.now();
    engine.signal(name, value);
  });

  return {
    survey,
    stats: () => engine.stats(),
    stop() {
      ended.abort();
      stop();
      release();
      deaf();
      reader.stop();
      engine.destroy();
    },
  };
}
