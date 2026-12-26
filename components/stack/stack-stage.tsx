"use client";

import { type CSSProperties, type PointerEvent, type ReactNode, useEffect, useEffectEvent, useId, useMemo, useRef, useState } from "react";
import { HUBS } from "@/components/field/formations";
import { Icon } from "@/components/icon";
import { Pager } from "@/components/pager";
import { FrameStill, spotOf } from "@/components/system/frame-still";
import { TiltSwitch } from "@/components/system/tilt-switch";
import type { StackData, Ui } from "@/content/dictionary";
import type { StackLevel } from "@/content/schema";
import { fill } from "@/lib/fill";
import { type Frame, packTags, placeTags, type Side, type Tag } from "@/lib/labels";
import { isStill, MICRO } from "@/lib/motion";
import { Network, pathBetween, type Spot } from "@/lib/network";
import { stackEdges } from "@/lib/stack-edges";
import { signal, trackers } from "@/lib/system";
import { StackList } from "./stack-list";

export type Filter = StackLevel | "tudo";

const filters: readonly Filter[] = ["tudo", "producao", "aprofundando"];
export const has = (levels: readonly StackLevel[], filter: Filter) => filter === "tudo" || levels.includes(filter);

/** Sem ninguém mexendo, a cena apresenta um caminho por vez. */
const TURN = 3400;
/** O raio do nó cresce com as ligações, como na formação do fundo. */
const RADII = HUBS.map((_, node) => 3.6 + stackEdges.filter((edge) => edge.includes(node)).length * 0.66);
/** O menor alvo de um nó, em pixels: o nome dele começa fora desta área, como no CSS. */
const TAP = 44;
/** O nó mais alto do grafo leva o nome em cima: embaixo dele passam os dos vizinhos. */
const HIGHEST = HUBS.reduce<number>((top, [, y], node) => (y > HUBS[top]![1] ? node : top), 0);
const sideOf = (node: number): Side => (node === HIGHEST ? "above" : "below");
/** Até onde um nome pode ir: um pouco além da moldura do grafo e, à direita, até a margem da seção. */
function roomOf(view: HTMLElement): Frame {
  const { left, top, bottom } = view.getBoundingClientRect();
  return { left: left - 16, right: view.parentElement!.getBoundingClientRect().right + 16, top: top - 8, bottom: bottom + 8 };
}
/** Nome sem lugar por este tempo, em milissegundos: os vizinhos viram de lado para ele caber. */
const PATIENCE = 500;
/** Fica fora do filtro: recua para o fundo e quase apaga. */
const AWAY = { reach: 1.5, depth: -34, presence: 0.1 };

/** Onde cada nó mora. Em pé o grafo se estreita e se alonga; com filtro, quem fica se junta em roda, com a nuvem no meio. */
function homes(inside: readonly boolean[], center: number, tall: boolean): Spot[] {
  const base = HUBS.map(([x, y, z]): Spot => (tall ? [(x - 2) * 0.58, y * 1.14 - 2, z * 0.6] : [x, y, z]));
  if (inside.every(Boolean)) return base;
  const angle = ([x, y]: Spot) => Math.atan2(y, x);
  const ring = base.flatMap((_, node) => (inside[node] && node !== center ? node : [])).sort((a, b) => angle(base[a]!) - angle(base[b]!));
  const [rx, ry] = tall ? [23, 23] : [37, 18];
  return base.map(([x, y], node): Spot => {
    if (node === center) return [0, 0, 6];
    if (!inside[node]) return [x * AWAY.reach, y * AWAY.reach, AWAY.depth];
    const turn = angle(base[ring[0]!]!) + (ring.indexOf(node) / ring.length) * Math.PI * 2;
    return [Math.cos(turn) * rx, Math.sin(turn) * ry, Math.sin(turn * 2) * 6];
  });
}

/** Radianos por pixel arrastado, até onde o grafo tomba, e quanto do embalo sobra por segundo depois de soltar. */
const ORBIT = { pace: 0.0062, most: 0.95, glide: 2.1 };
/** Depois deste tempo parado, em segundos, ele volta devagar a ficar de frente. */
const ORBIT_REST = 5;

/** O que a rede e a página dizem uma à outra, fora do estado do React. */
interface Model {
  net: Network;
  inside: readonly boolean[];
  visible: boolean;
}

/** O giro que a pessoa deu no grafo: onde ele está, o embalo e a mão que o segura. */
interface Orbit {
  yaw: number;
  pitch: number;
  speed: { yaw: number; pitch: number };
  hand: { x: number; y: number; at: number } | null;
  idle: number;
}

interface StackStageProps {
  stack: StackData;
  text: Ui["stack"];
  tilt: Ui["system"]["tilt"];
  /** O título da seção, que divide a tela com o grafo. */
  children: ReactNode;
}

/** Um passo do giro: o embalo de quem soltou e, depois de um tempo sem ninguém, a volta para a frente. */
function turn(orbit: Orbit, seconds: number) {
  const { hand, speed, yaw, pitch } = orbit;
  orbit.idle = hand ? 0 : orbit.idle + seconds;
  if (!hand) {
    const fade = Math.exp(-seconds * ORBIT.glide);
    speed.yaw *= fade;
    speed.pitch *= fade;
    orbit.yaw += speed.yaw * seconds;
    orbit.pitch = Math.min(Math.max(pitch + speed.pitch * seconds, -ORBIT.most), ORBIT.most);
    if (orbit.idle > ORBIT_REST) {
      // Pelo caminho mais curto, e não desenrolando as voltas que a pessoa deu.
      orbit.yaw = Math.atan2(Math.sin(orbit.yaw), Math.cos(orbit.yaw)) * Math.exp(-seconds * 0.9);
      orbit.pitch *= Math.exp(-seconds * 0.9);
    }
  }
  if (Math.abs(orbit.yaw - yaw) + Math.abs(orbit.pitch - pitch) > 1e-5 || hand) signal("orbit", { yaw: orbit.yaw, pitch: orbit.pitch });
}

/**
 * O grafo da stack é o fundo vivo: dez nós de pinos e os cabos entre eles. Apontar um nó acende o caminho dele até a
 * produção; arrastar um nó puxa os vizinhos pelas molas, e arrastar o vazio gira o grafo em três dimensões; o filtro
 * reorganiza a rede. No toque quem gira é a rolagem, e o dedo só escolhe o nó: arrastar é sempre da página. Os botões
 * embaixo fazem o mesmo por teclado e leitor de tela, e a lista completa, com uso e objetivo de cada tecnologia, está
 * sempre na página.
 */
export default function StackStage({ stack: { items, levels, links }, text, tilt, children }: StackStageProps) {
  const group = useId();
  const layer = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const chips = useRef<HTMLUListElement>(null);
  const goal = items.findIndex((item) => item.id === "cloud");
  const [filter, setFilter] = useState<Filter>("tudo");
  const [active, setActive] = useState(0);
  const [touched, setTouched] = useState(false);
  const inside = useMemo(() => items.map((item) => has(item.levels, filter)), [items, filter]);
  const path = useMemo(() => pathBetween(stackEdges, active, goal), [active, goal]);
  const mask = path.reduce((bits, node) => bits | (1 << node), 0);
  const item = items[active]!;
  const model = useRef<Model | null>(null);
  const grip = useRef<{ node: number; x: number; y: number } | null>(null);
  const orbit = useRef<Orbit>({ yaw: 0, pitch: 0, speed: { yaw: 0, pitch: 0 }, hand: null, idle: 0 });

  const tour = useEffectEvent(() => {
    if (touched || !model.current?.visible) return;
    const shown = items.flatMap((_, index) => (inside[index] ? index : []));
    setActive(shown[(shown.indexOf(active) + 1) % shown.length]!);
  });

  useEffect(() => signal("hot", mask), [mask]);

  // Na foto não há motor que arrume os nomes: eles se acomodam quando ela aparece, muda de tamanho ou acende outro nó.
  useEffect(() => {
    const frame = view.current;
    const photo = frame?.querySelector<HTMLElement>(".frame-still");
    if (!frame || !photo) return;
    const names = [...photo.querySelectorAll<HTMLElement>(".graph-tag")];
    const settle = () => {
      if (photo.offsetWidth === 0) return;
      const tags = names.map((name, index): Tag => {
        const { left, top, width } = name.getBoundingClientRect();
        const plate = name.firstElementChild as HTMLElement;
        const rank = index === active ? 2 : Number(path.includes(index));
        return { x: inside[index] ? left + width / 2 : NaN, y: top + width / 2, gap: width / 2 + 2, width: plate.offsetWidth, height: plate.offsetHeight, rank };
      });
      packTags(tags, tags.map((_, index) => sideOf(index)), roomOf(frame)).forEach((side, index) => {
        names[index]!.dataset.side = side ?? sideOf(index)!;
        names[index]!.toggleAttribute("data-shy", !side);
      });
    };
    const watcher = new ResizeObserver(settle);
    watcher.observe(photo);
    return () => watcher.disconnect();
  }, [active, inside, path]);

  // A fileira acompanha o nó aceso. Só para o lado: a página não se mexe.
  useEffect(() => {
    const chip = chips.current?.children[active] as HTMLElement | undefined;
    chip?.parentElement?.scrollTo({ left: chip.offsetLeft - 20, behavior: isStill() ? "auto" : "smooth" });
  }, [active]);

  /* A rede de molas anda no compasso do fundo: o motor desenha os nós onde ela diz, e diz onde eles caíram na tela. */
  useEffect(() => {
    const [node, frame] = [layer.current, view.current];
    if (!node || !frame || isStill()) return;
    const tall = matchMedia("(max-aspect-ratio: 4/5)").matches;
    const all = items.map(() => true);
    const net = new Network(homes(all, goal, tall), stackEdges);
    const count = items.length;
    const presence = new Float32Array(count).fill(1);
    const state: Model = { net, inside: all, visible: false };
    model.current = state;
    const offsets = new Float32Array(count * 4);
    // Os três últimos pontos medem, em volta do nó que está na mão, quanto um passo em cada eixo do grafo anda na tela.
    const points: Spot[] = Array.from({ length: count + 3 }, () => [0, 0, 0]);
    const sizes = new Float32Array(count);
    // Os nomes: o tamanho de cada placa, o lado em que ela está, o que ela prefere e desde quando espera apagada.
    const names = [...node.children] as HTMLElement[];
    const tags = names.map((): Tag => ({ x: 0, y: 0, gap: 0, width: 0, height: 0, rank: 0 }));
    const sides = names.map((_, index) => sideOf(index));
    let wish = [...sides];
    const shy = new Float64Array(count);
    let sought = 0;
    const plates = new ResizeObserver((entries) => {
      for (const { target, borderBoxSize } of entries) {
        const tag = tags[names.indexOf(target.parentElement!)];
        if (tag) [tag.width, tag.height] = [borderBoxSize[0]!.inlineSize, borderBoxSize[0]!.blockSize];
      }
    });
    for (const name of names) plates.observe(name.firstElementChild!);
    /** O nome que perdeu o lugar apaga onde está, e só depois acende no lugar novo: nenhum atravessa o nó. */
    const settle = (now: number) => {
      const room = roomOf(frame);
      let placed = placeTags(tags, wish, room);
      if (now - sought > PATIENCE && placed.some((side, index) => !side && state.inside[index] && shy[index]! > 0 && now - shy[index]! > PATIENCE)) {
        sought = now;
        placed = packTags(tags, wish, room);
      }
      wish = wish.map((side, index) => placed[index] ?? side);
      placed.forEach((side, index) => {
        const waiting = shy[index]!;
        if (side === sides[index] && !waiting) return;
        if (!waiting) {
          shy[index] = now;
          names[index]!.dataset.shy = "";
        } else if (side && now - waiting > MICRO) {
          shy[index] = 0;
          names[index]!.dataset.side = sides[index] = side;
          delete names[index]!.dataset.shy;
        }
      });
    };
    let last = performance.now();
    let shade = -1;
    const tracker = {
      scene: "stack" as const,
      points,
      paint(places: Float32Array, shown: number) {
        const now = performance.now();
        const seconds = Math.min((now - last) / 1000, 0.05);
        last = now;
        const opacity = Math.min(Math.max((shown - 0.6) / 0.3, 0), 1);
        state.visible = opacity > 0.5;
        if (opacity !== shade) {
          shade = opacity;
          node.style.opacity = opacity.toFixed(3);
          node.style.visibility = opacity > 0 ? "visible" : "hidden";
        }
        if (shown === 0) return;
        const hand = grip.current;
        if (hand && places.length > 0) {
          // O menor passo no espaço do grafo que põe o nó debaixo do ponteiro, com ele virado para qualquer lado.
          const [cx, cy] = [places[hand.node * 3]!, places[hand.node * 3 + 1]!];
          const axes = [0, 1, 2].map((axis) => [places[(count + axis) * 3]! - cx, places[(count + axis) * 3 + 1]! - cy] as const);
          const sum = (pick: (u: number, v: number) => number) => axes.reduce((total, [u, v]) => total + pick(u, v), 0);
          const [xx, xy, yy] = [sum((u) => u * u), sum((u, v) => u * v), sum((_, v) => v * v)];
          const area = xx * yy - xy * xy || 1;
          const [dx, dy] = [hand.x - cx, hand.y - cy];
          const [p, q] = [(yy * dx - xy * dy) / area, (xx * dy - xy * dx) / area];
          const from = net.spot(hand.node);
          net.held = { node: hand.node, to: axes.map(([u, v], axis) => from[axis]! + u * p + v * q) as unknown as Spot };
        } else net.held = null;
        net.step(seconds);
        turn(orbit.current, seconds);
        let far = Infinity;
        for (let i = 0; i < count && places.length > 0; i += 1) far = Math.min(far, places[i * 3 + 2]!);
        for (let i = 0; i < count; i += 1) {
          const goalOf = state.inside[i] ? 1 : AWAY.presence;
          presence[i] = presence[i]! + (goalOf - presence[i]!) * (1 - Math.exp(-seconds * 5));
          const spot = net.spot(i);
          points[i] = spot;
          HUBS[i]!.forEach((value, axis) => (offsets[i * 4 + axis] = spot[axis]! - value));
          offsets[i * 4 + 3] = presence[i]!;
          if (places.length === 0) continue;
          const label = names[i]!;
          const [x, y, unit] = [places[i * 3]!, places[i * 3 + 1]!, places[i * 3 + 2]!];
          // Primeiro escolhe lugar o nó aceso, depois o caminho dele, depois quem está mais perto. Fora do filtro, ninguém.
          const rank = label.dataset.active === "true" ? 3 : label.dataset.hot === "true" ? 2 : Math.min(unit / far, 2) - 1;
          Object.assign(tags[i]!, { x: state.inside[i] ? x : NaN, y, gap: Math.max(unit * RADII[i]!, TAP / 2) + 2, rank });
          label.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
          if (Math.abs(unit / sizes[i]! - 1) < 0.02) continue;
          // Quem está atrás fica menor, mais apagado e por baixo: é o que faz o giro ser lido como volume.
          sizes[i] = unit;
          label.style.setProperty("--unit", `${unit.toFixed(2)}px`);
          label.style.zIndex = String(Math.round(unit * 100));
          label.style.setProperty("--near", Math.min(0.66 + (unit / far - 1) * 0.9, 1).toFixed(2));
        }
        if (places.length > 0) settle(now);
        const [x, y, z] = points[hand?.node ?? goal]!;
        points[count] = [x + 1, y, z];
        points[count + 1] = [x, y + 1, z];
        points[count + 2] = [x, y, z + 1];
        signal("nodes", offsets);
      },
    };
    trackers.add(tracker);
    const timer = setInterval(tour, TURN);
    return () => {
      trackers.delete(tracker);
      plates.disconnect();
      clearInterval(timer);
    };
  }, [items, goal]);

  useEffect(() => {
    const state = model.current;
    if (!state) return;
    state.inside = inside;
    state.net.move(homes(inside, goal, matchMedia("(max-aspect-ratio: 4/5)").matches));
  }, [inside, goal]);

  function show(index: number) {
    setTouched(true);
    setActive(index);
  }

  function choose(next: Filter) {
    setFilter(next);
    setTouched(true);
    if (!has(item.levels, next)) setActive(items.findIndex(({ levels }) => has(levels, next)));
  }

  /** Arrastar o vazio em volta dos nós gira o grafo inteiro, com embalo. Só com o mouse: o dedo rola a página. */
  const spin = {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (event.button !== 0 || event.pointerType !== "mouse") return;
      event.currentTarget.setPointerCapture(event.pointerId);
      // Quem já girou não precisa mais do convite, e o revezamento não troca o nó no meio do gesto.
      event.currentTarget.dataset.spun = "";
      setTouched(true);
      orbit.current.hand = { x: event.clientX, y: event.clientY, at: event.timeStamp };
      orbit.current.speed = { yaw: 0, pitch: 0 };
    },
    onPointerMove: (event: PointerEvent) => {
      const { hand, speed } = orbit.current;
      if (!hand) return;
      const seconds = Math.max((event.timeStamp - hand.at) / 1000, 0.004);
      const [yaw, pitch] = [(hand.x - event.clientX) * ORBIT.pace, (event.clientY - hand.y) * ORBIT.pace];
      orbit.current.yaw += yaw;
      orbit.current.pitch = Math.min(Math.max(orbit.current.pitch + pitch, -ORBIT.most), ORBIT.most);
      // A velocidade é a média do gesto, e não a do último pixel: soltar parado para o grafo.
      speed.yaw += (yaw / seconds - speed.yaw) * 0.35;
      speed.pitch += (pitch / seconds - speed.pitch) * 0.35;
      orbit.current.hand = { x: event.clientX, y: event.clientY, at: event.timeStamp };
    },
    onPointerUp: (event: PointerEvent) => {
      const { hand } = orbit.current;
      if (hand && event.timeStamp - hand.at > 90) orbit.current.speed = { yaw: 0, pitch: 0 };
      orbit.current.hand = null;
    },
    onPointerCancel: () => (orbit.current.hand = null),
  };

  const drag = (index: number) => ({
    onPointerEnter: (event: PointerEvent) => event.pointerType === "mouse" && !grip.current && show(index),
    onClick: () => show(index),
    onPointerDown: (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      show(index);
      event.currentTarget.setPointerCapture(event.pointerId);
      grip.current = { node: index, x: event.clientX, y: event.clientY };
    },
    onPointerMove: (event: PointerEvent) => {
      if (grip.current?.node === index) grip.current = { node: index, x: event.clientX, y: event.clientY };
    },
    onPointerUp: () => (grip.current = null),
    onPointerCancel: () => (grip.current = null),
  });

  return (
    <>
      <div data-lead="" className="graph-stage">
        <div data-quiet="" className="graph-head">
          {children}
          <fieldset className="graph-filter">
            <legend className="sr-only">{text.filter}</legend>
            {filters.map((id) => (
              <label key={id} className="choice justify-center gap-2 px-3 whitespace-nowrap">
                <input type="radio" name={group} value={id} checked={filter === id} onChange={() => choose(id)} />
                {id === "tudo" ? text.all : levels[id]}
                <span className="font-mono text-code max-sm:hidden">{items.filter((tech) => has(tech.levels, id)).length}</span>
              </label>
            ))}
          </fieldset>
          <p className="sr-only" aria-live="polite">
            {filter === "tudo" ? "" : fill(text.count, { count: inside.filter(Boolean).length, level: levels[filter] })}
          </p>
        </div>

        <div ref={view} aria-hidden="true" data-anchor="" data-hold="" data-cursor="orbit" {...spin} className="graph-view">
          <FrameStill name="stack">
            {items.map((tech, index) => (
              <span
                key={tech.id}
                data-hot={path.includes(index)}
                data-active={index === active}
                data-off={!inside[index]}
                data-side={sideOf(index)}
                style={{ ...spotOf("stack", index), "--r": RADII[index] } as CSSProperties}
                className="graph-tag"
              >
                <span>{tech.short}</span>
              </span>
            ))}
          </FrameStill>
        </div>

        <ul ref={chips} data-quiet="0.8" className="slider-row graph-chips">
          {items.map((tech, index) => (
            <li key={tech.id} hidden={!inside[index]}>
              <button
                type="button"
                aria-pressed={index === active}
                data-hot={path.includes(index)}
                onClick={() => show(index)}
                onFocus={(event) => event.currentTarget.matches(":focus-visible") && show(index)}
                className="chip"
              >
                {tech.short}
              </button>
            </li>
          ))}
        </ul>
        <Pager row={chips} version={filter} className="lg:hidden" />
        <div data-quiet="0.9" className="graph-hint">
          <p aria-hidden="true">
            <Icon name="orbit" className="size-4.5" />
            <span className="pointer-coarse:hidden">{text.spin.mouse}</span>
            <span className="pointer-fine:hidden">{text.spin.touch}</span>
          </p>
          <TiltSwitch text={tilt} />
        </div>

        <div data-quiet="" aria-live={touched ? "polite" : "off"} className="graph-detail">
          <div key={item.id} className="graph-fact">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 lg:block">
              <h3 className="text-title leading-snug font-semibold tracking-tight">{item.name}</h3>
              <p className="stack-levels">
                {item.levels.map((level) => (
                  <span key={level} data-level={level} className="level">
                    {levels[level]}
                  </span>
                ))}
              </p>
            </div>
            <p className="mt-2 text-control leading-normal lg:text-base">{item.use}</p>
            <p className="mt-1.5 text-control leading-normal text-soft lg:mt-2 lg:text-base">
              <strong className="text-ink">{text.goal} </strong>
              {item.goal}
            </p>
          </div>
          <p className="mt-3 text-note text-mute">{text.path}</p>
          <ol className="route">
            {path.map((node, order) => (
              <li key={node} style={{ "--ordem": order } as CSSProperties}>
                {items[node]!.short}
              </li>
            ))}
          </ol>
        </div>

        <div ref={layer} aria-hidden="true" className="spots graph-nodes">
          {items.map((tech, index) => (
            <button
              key={tech.id}
              type="button"
              tabIndex={-1}
              data-hot={path.includes(index)}
              data-active={index === active}
              data-off={!inside[index]}
              data-side={sideOf(index)}
              data-cursor="drag"
              {...drag(index)}
              style={{ "--r": RADII[index] } as CSSProperties}
              className="graph-node"
            >
              <span>{tech.short}</span>
            </button>
          ))}
        </div>
      </div>
      <StackList items={items} levels={levels} links={links} text={text} filter={filter} />
    </>
  );
}
