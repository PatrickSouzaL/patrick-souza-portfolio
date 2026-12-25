import { isStill } from "./motion";

export interface Point {
  x: number;
  y: number;
}

interface Flight {
  /** Quantos pacotes, um atrás do outro. */
  count?: number;
  /** O que viaja escrito: os pontos de um critério, o valor de uma despesa. Vai na frente. */
  label?: string;
  tone?: "good" | "bad" | "plain";
  duration?: number;
  delay?: number;
  /** Quanto o caminho se curva, em fração da distância. Negativo curva para o outro lado. */
  bend?: number;
}

interface Trip {
  label: string;
  tone?: Flight["tone"];
  /** Tempo entre duas paradas, e em cada uma. */
  pace?: number;
  hold?: number;
  /** Termina barrada: em vez de sumir no destino, ricocheteia e cai. */
  fall?: boolean;
  /** Chamado ao chegar em cada parada. A primeira é a de saída. */
  onReach?: (stop: number) => void;
  /** Interrompe a viagem: ela some, e quem espera segue. */
  signal?: AbortSignal;
}

const STEPS = 14;
/** Intervalo entre dois pacotes do mesmo trem. */
const GAP = 55;

function center(place: Element | Point): Point {
  if (!(place instanceof Element)) return place;
  const { left, top, width, height } = place.getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2 };
}

/**
 * Manda pacotes de luz de uma peça para outra, por cima da página, em curva. Resolve quando o primeiro chega. Sem
 * movimento, chega na hora: quem espera por ela não precisa saber.
 */
export async function fly(from: Element | Point, to: Element | Point, { count = 1, label, tone = "good", duration = 620, delay = 0, bend = 0.22 }: Flight = {}) {
  const sky = document.querySelector(".flights");
  if (!sky || isStill() || document.hidden) return;
  const a = center(from);
  const b = center(to);
  const turn = { x: (a.x + b.x) / 2 + (b.y - a.y) * bend, y: (a.y + b.y) / 2 - (b.x - a.x) * bend };
  const path = (upright: boolean) =>
    Array.from({ length: STEPS + 1 }, (_, step): Keyframe => {
      const t = step / STEPS;
      const u = 1 - t;
      const x = u * u * a.x + 2 * u * t * turn.x + t * t * b.x;
      const y = u * u * a.y + 2 * u * t * turn.y + t * t * b.y;
      const angle = Math.atan2(u * (turn.y - a.y) + t * (b.y - turn.y), u * (turn.x - a.x) + t * (b.x - turn.x));
      const size = upright ? 1 - t * 0.35 : 0.7 + Math.sin(t * Math.PI) * 0.6;
      return { transform: `translate3d(${x}px, ${y}px, 0) rotate(${upright ? 0 : angle}rad) scale(${size})`, opacity: Math.min(t * 9, u * 7, 1) };
    });

  const send = (order: number) => {
    const node = document.createElement(label && order === 0 ? "b" : "i");
    if (label && order === 0) node.textContent = label;
    node.dataset.tone = tone;
    sky.append(node);
    const flight = node.animate(path(node.tagName === "B"), { duration, delay: delay + order * GAP, easing: "cubic-bezier(0.45, 0, 0.3, 1)", fill: "both" });
    return flight.finished.catch(() => {}).then(() => node.remove());
  };
  await Array.from({ length: count + (label ? 1 : 0) }, (_, order) => send(order))[0];
}

/** Um ponto da página perto de uma peça, para o caminho passar ao lado dela. */
export function spot(place: Element, x: number, y: number): Point {
  const from = center(place);
  return { x: from.x + x, y: from.y + y };
}

/**
 * Uma etiqueta que para em cada peça do caminho antes de seguir. Anda com a página, e não com a tela: rolar durante a
 * viagem não a descola das paradas. Sem movimento, todas as paradas acontecem de uma vez. Devolve se chegou ao fim.
 */
export async function travel(places: ReadonlyArray<Element | Point>, { label, tone = "good", pace = 380, hold = 90, fall = false, onReach, signal }: Trip) {
  const sky = document.querySelector(".flights-page");
  if (!sky || isStill() || document.hidden) {
    places.forEach((_, stop) => onReach?.(stop));
    return true;
  }
  const node = document.createElement("b");
  node.textContent = label;
  node.dataset.tone = tone;
  sky.append(node);
  // A etiqueta inteira dentro da tela, mesmo quando a peça encosta na margem.
  const edge = node.offsetWidth / 2 + 10;
  const points = places.map((place) => {
    const { x, y } = center(place);
    return { x: Math.min(Math.max(x, edge), innerWidth - edge) + scrollX, y: y + scrollY };
  });
  const put = ({ x, y }: Point, rest = "scale(1)") => `translate3d(${x}px, ${y}px, 0) ${rest}`;
  const total = (points.length - 1) * (pace + hold);
  const frames = points.flatMap((point, stop): Keyframe[] => {
    if (stop === 0) return [{ offset: 0, opacity: 0, transform: put(point, "scale(0.5)"), easing: "cubic-bezier(0.5, 0, 0.2, 1)" }];
    const leave = (stop * (pace + hold)) / total;
    return [
      { offset: Math.max(leave - hold / total, 0), opacity: 1, transform: put(point, "scale(1.16)"), easing: "ease-out" },
      { offset: Math.min(leave, 1), opacity: 1, transform: put(point), easing: "cubic-bezier(0.5, 0, 0.2, 1)" },
    ];
  });
  const timers = points.map((_, stop) => setTimeout(() => onReach?.(stop), stop * (pace + hold) - (stop > 0 ? hold : 0)));
  const flight = node.animate(frames, { duration: total, fill: "both" });
  signal?.addEventListener(
    "abort",
    () => {
      timers.forEach(clearTimeout);
      node.remove();
      flight.cancel();
    },
    { once: true },
  );
  const arrived = await flight.finished.then(
    () => true,
    () => false,
  );
  if (!arrived) return false;
  const end = points.at(-1)!;
  // Quem foi barrado ricocheteia e cai; quem chegou some no destino.
  const exit: Keyframe[] = fall
    ? [
        { opacity: 1, transform: put(end), easing: "cubic-bezier(0.2, 0.8, 0.4, 1)" },
        { offset: 0.35, opacity: 1, transform: put({ x: end.x - 46, y: end.y - 34 }, "rotate(-14deg)"), easing: "cubic-bezier(0.6, 0, 0.9, 0.5)" },
        { opacity: 0, transform: put({ x: end.x - 96, y: end.y + 150 }, "rotate(-52deg) scale(0.8)") },
      ]
    : [
        { opacity: 1, transform: put(end) },
        { opacity: 0, transform: put(end, "scale(0.7)") },
      ];
  await node.animate(exit, { duration: fall ? 620 : 180, fill: "both" }).finished.catch(() => {});
  node.remove();
  return !signal?.aborted;
}
