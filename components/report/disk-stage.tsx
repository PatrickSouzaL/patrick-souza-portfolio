import { type CSSProperties, type PointerEvent, type ReactNode, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/icon";
import { Pager } from "@/components/pager";
import { Phrase } from "@/components/phrase";
import { FrameStill } from "@/components/system/frame-still";
import { Aim } from "@/lib/aim";
import { fill } from "@/lib/fill";
import { folderBlocks, percent, type Place } from "@/lib/folder-blocks";
import { formatCount, formatGb, formatPercent } from "@/lib/format";
import { gsap } from "@/lib/gsap";
import { isStill, Sequence } from "@/lib/motion";
import { notice, signal } from "@/lib/system";
import { useSignature } from "@/lib/use-signature";
import type { ReportProps } from "./disk-report";

const NONE = -1;
/** A varredura do relatório levou 12 segundos. Aqui ela passa acelerada. */
const SWEEP = 3600;
const SCAN_SECONDS = 12;
/** Repouso do plano, em graus, e quanto ele acompanha o ponteiro. */
const TILT = { x: 32, y: 0, follow: 8 };
const FLIGHT = 0.75;
/** O que faz parte de uma pasta aberta. Com o mouse, um clique fora disto volta ao disco inteiro. */
const KEEP = ".city, .disk-list, .folder-detail";
const WHOLE: Place = { left: 0, top: 0, width: 100, height: 100 };

const middle = ({ left, top, width, height }: Place) => ({ x: left + width / 2, y: top + height / 2 });
/** Altura do bloco em repouso, em rem: pasta maior, bloco mais alto. */
const riseOf = (share: number) => 0.45 + 2.3 * Math.sqrt(share);
const clock = (seconds: number) => `00:00:${String(Math.round(seconds)).padStart(2, "0")}`;

/**
 * O disco como maquete: cada pasta é um bloco, com área proporcional ao espaço que ocupa. Apontar levanta o bloco e põe a
 * pasta no painel ao lado, que fica com ela até outra ser apontada: dá para levar o mouse até lá e ler. Clicar voa para
 * dentro do bloco, onde estão as subpastas, e só Esc, ou um clique fora, volta. "Rodar varredura" passa uma parede de luz
 * pelo plano: os blocos brotam quando ela os encontra, e os contadores sobem com a área já lida. Os botões embaixo do mapa
 * são o controle de verdade, por teclado e leitor de tela; o mapa é a figura.
 */
export function DiskStage({ report: { folders, disk, machine }, text, locale }: ReportProps) {
  const blocks = useMemo(() => folderBlocks(folders), [folders]);
  const root = useRef<HTMLDivElement>(null);
  const plane = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const sequence = useRef(new Sequence());
  const [inside, setInside] = useState(NONE);
  /** A pasta do painel ao lado, e se há alguém apontando: sem ninguém, o bloco baixa, e o painel continua com ela. */
  const [pointed, setPointed] = useState(0);
  const [raised, setRaised] = useState(false);
  const [scanning, setScanning] = useState(false);
  const aim = useRef<Aim>(null);
  const reading = () => (aim.current ??= new Aim(() => find(".folder-detail")));
  const shown = inside === NONE ? pointed : inside;
  const folder = folders[shown]!;
  const share = (gb: number) => formatPercent(gb / disk.localGb);

  useSignature(root, { play: scan, margin: 45 });

  const find = <T extends HTMLElement>(selector: string) => root.current?.querySelector<T>(selector);
  const slabs = () => Array.from(root.current?.querySelectorAll<HTMLElement>(".slab") ?? []);

  /* ---------- Varredura ---------- */

  function write(progress: number) {
    const x = progress * 100;
    // Os contadores sobem com a área que a luz já varreu, e não com o relógio.
    const swept = folders.reduce((sum, { gb }, index) => {
      const { left, width } = blocks[index]!.place;
      return sum + gb * Math.min(Math.max((x - left) / width, 0), 1);
    }, 0);
    const done = swept / folders.reduce((sum, { gb }) => sum + gb, 0);
    const put = (name: string, value: string) => {
      const node = find(`[data-count="${name}"]`);
      if (node && node.textContent !== value) node.textContent = value;
    };
    put("local", formatGb(disk.localGb * done, locale));
    put("cloud", formatGb(disk.cloudGb * done, locale));
    put("files", formatCount(Math.round(disk.files * done), locale));
    put("folders", formatCount(Math.round(disk.folders * done), locale));
    put("clean", formatGb(disk.cleanableGb * done, locale));
    put("time", progress === 1 ? machine.scan : clock(progress * SCAN_SECONDS));
    return x;
  }

  function scan() {
    if (isStill()) return;
    const run = sequence.current;
    run.stop();
    leave();
    setScanning(true);
    signal("scan");
    const all = slabs();
    all.forEach((slab) => {
      slab.dataset.wait = "";
      delete slab.dataset.found;
    });
    const wall = find(".scan-wall")!;
    const place = find("[data-count=place]")!;
    wall.style.opacity = "1";
    let reading = "";
    run.count(SWEEP, (progress) => {
      const x = write(progress);
      wall.style.transform = `translateX(${x}cqw)`;
      const under = blocks.flatMap(({ place: { left, width }, cells }, index) =>
        x >= left && x <= left + width ? cells.map((cell) => ({ index, name: cell.name, at: left + (cell.place.left / 100) * width })) : [],
      );
      const current = under.findLast((cell) => cell.at <= x);
      const next = current ? fill(text.reading, { place: `${folders[current.index]!.name} › ${current.name}` }) : reading;
      if (next !== reading) place.textContent = reading = next;
      all.forEach((slab, index) => {
        if (slab.dataset.wait === undefined || blocks[index]!.place.left + blocks[index]!.place.width * 0.3 > x) return;
        delete slab.dataset.wait;
        slab.dataset.found = "";
      });
      if (progress < 1) return;
      all.forEach((slab) => delete slab.dataset.wait);
      wall.style.opacity = "0";
      place.textContent = text.scanned;
      setScanning(false);
    });
    run.after(SWEEP, () => notice(fill(text.noticeScan, { count: formatCount(disk.files, locale) })));
  }

  /* ---------- Voo para dentro de uma pasta ---------- */

  function tilt(x: number, y: number, duration = 0.5) {
    if (plane.current) gsap.to(plane.current, { rotationX: x, rotationY: y, rotation: 0, duration: isStill() ? 0 : duration, overwrite: "auto" });
  }

  function enter(index: number) {
    const target = blocks[index]!.place;
    const from = middle(target);
    sequence.current.stop();
    reading().cancel();
    setInside(index);
    setPointed(index);
    setRaised(false);
    signal("seek", 0.2 + (index / folders.length) * 0.8);
    tilt(0, 0, FLIGHT);
    slabs().forEach((slab, order) => {
      const here = order === index;
      const at = middle(blocks[order]!.place);
      const away = Math.hypot(at.x - from.x, at.y - from.y) || 1;
      gsap.to(slab, {
        ...percent(here ? WHOLE : blocks[order]!.place),
        xPercent: here ? 0 : ((at.x - from.x) / away) * 90,
        yPercent: here ? 0 : ((at.y - from.y) / away) * 90,
        autoAlpha: here ? 1 : 0,
        duration: isStill() ? 0 : here ? FLIGHT : FLIGHT * 0.6,
        overwrite: "auto",
      });
    });
  }

  function leave() {
    setInside(NONE);
    tilt(TILT.x, TILT.y, FLIGHT);
    slabs().forEach((slab, order) => {
      gsap.to(slab, { ...percent(blocks[order]!.place), xPercent: 0, yPercent: 0, autoAlpha: 1, duration: isStill() ? 0 : FLIGHT, overwrite: "auto" });
    });
  }

  const toggle = (index: number) => (index === inside ? leave() : enter(index));

  function follow(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" || inside !== NONE || isStill()) return;
    const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
    tilt(TILT.x - ((event.clientY - top) / height - 0.5) * TILT.follow, TILT.y + ((event.clientX - left) / width - 0.5) * TILT.follow * 1.6);
  }

  function point(index: number) {
    setPointed(index);
    setRaised(true);
    signal("seek", 0.2 + (index / folders.length) * 0.8);
  }

  /** O mouse chegou a um bloco. Se ele está a caminho do painel, só de passagem por este, a pasta não troca. */
  function choose(event: PointerEvent, index: number) {
    if (event.pointerType !== "mouse" || inside !== NONE) return;
    reading().move(event);
    if (index === pointed && raised) reading().cancel();
    else reading().choose(() => point(index));
  }

  function release() {
    reading().cancel();
    if (inside === NONE) tilt(TILT.x, TILT.y);
  }

  const close = useEffectEvent(leave);
  useEffect(() => {
    if (inside === NONE) return;
    const ended = new AbortController();
    const outside = ({ target, button, pointerType, clientX }: globalThis.PointerEvent) => {
      // No celular fechar a pasta mudaria a altura do que está acima de quem lê: lá se fecha pelo botão, ou no próprio bloco.
      if (pointerType !== "mouse" || button !== 0 || clientX >= document.documentElement.clientWidth) return;
      if (!(target instanceof Element && target.closest(KEEP))) close();
    };
    const escape = ({ key, target }: globalThis.KeyboardEvent) => key === "Escape" && !(target instanceof Element && target.closest("dialog")) && close();
    document.addEventListener("pointerdown", outside, { signal: ended.signal });
    document.addEventListener("keydown", escape, { signal: ended.signal });
    return () => ended.abort();
  }, [inside]);
  useEffect(() => () => aim.current?.cancel(), []);

  const count = (name: string, value: string) => <span data-count={name}>{value}</span>;
  const kpis: ReadonlyArray<{ label: string; value: ReactNode; note: ReactNode }> = [
    { label: text.local, value: count("local", formatGb(disk.localGb, locale)), note: fill(text.localNote, { total: formatGb(disk.totalGb, locale) }) },
    { label: text.cloud, value: count("cloud", formatGb(disk.cloudGb, locale)), note: text.cloudNote },
    {
      label: text.files,
      value: count("files", formatCount(disk.files, locale)),
      note: <Phrase text={text.filesNote} parts={{ count: count("folders", formatCount(disk.folders, locale)) }} />,
    },
    { label: text.clean, value: count("clean", formatGb(disk.cleanableGb, locale)), note: text.cleanNote },
  ];

  return (
    <div
      ref={root}
      data-lead=""
      data-warm=""
      data-scanning={scanning}
      onPointerMove={(event) => event.pointerType === "mouse" && reading().move(event)}
      onPointerLeave={(event) => event.pointerType === "mouse" && setRaised(false)}
      className="disk-stage"
    >
      <div data-quiet="" className="disk-title flex flex-wrap items-baseline justify-between gap-x-4">
        <h3 className="display-3">{text.folders}</h3>
        <p className="text-note text-mute">{text.sample}</p>
        <p aria-hidden="true" className="text-note text-mute max-lg:hidden">
          {inside === NONE ? text.open : text.close}
        </p>
      </div>

      <div role="img" aria-label={fill(text.map, { count: folders.length })} onPointerMove={follow} onPointerLeave={release} className="city">
        <div ref={plane} data-inside={inside !== NONE} className="city-plane">
          {folders.map((item, index) => {
            const block = blocks[index]!;
            return (
              <div
                key={item.name}
                onClick={() => toggle(index)}
                onPointerEnter={(event) => choose(event, index)}
                data-on={index === inside}
                data-peek={raised && index === pointed}
                className="slab"
                style={{ ...percent(block.place), "--rise": `${riseOf(item.gb / disk.localGb)}rem` } as CSSProperties}
              >
                <span className="slab-front" />
                <span className="slab-side" />
                <span className="slab-top">
                  <span className="folder-label">
                    <span className="block font-semibold">{item.name}</span>
                    <span className="block font-mono text-code whitespace-nowrap">{formatGb(item.gb, locale)}</span>
                  </span>
                  <span className="folder-cells">
                    {block.cells.map((cell, order) => (
                      <span key={cell.name} style={{ ...percent(cell.place), "--tone": `${Math.max(30 - order * 5, 11)}%` } as CSSProperties}>
                        {index === inside && (
                          <span className="cell-label">
                            <span className="block font-semibold">{cell.name}</span>
                            <span className="block font-mono text-code whitespace-nowrap">{formatGb(cell.gb, locale)}</span>
                          </span>
                        )}
                      </span>
                    ))}
                  </span>
                </span>
              </div>
            );
          })}
          <span className="scan-wall" />
        </div>
      </div>
      <ul ref={list} data-quiet="0.9" className="slider-row disk-list">
        <li>
          <button type="button" aria-pressed={inside === NONE} onClick={leave} className="chip">
            {text.back}
          </button>
        </li>
        {folders.map((item, index) => (
          <li key={item.name}>
            <button
              type="button"
              aria-pressed={index === inside}
              onClick={() => toggle(index)}
              onPointerEnter={(event) => choose(event, index)}
              onPointerLeave={release}
              onFocus={(event) => event.currentTarget.matches(":focus-visible") && inside === NONE && point(index)}
              onBlur={() => setRaised(false)}
              className="chip"
            >
              {item.name} <span className="font-mono text-code">{share(item.gb)}</span>
            </button>
          </li>
        ))}
      </ul>
      <Pager row={list} className="lg:hidden" />

      <div aria-hidden="true" data-anchor="" className="disk-dock">
        <FrameStill name="disk" />
      </div>
      <div data-quiet="" data-idle={inside === NONE} aria-live="polite" className="folder-detail">
        <p className="flex items-baseline justify-between gap-4 text-base font-semibold">
          {folder.name}
          <span className="font-mono text-code">
            {formatGb(folder.gb, locale)} · {share(folder.gb)}
          </span>
        </p>
        <ul className="mt-1.5">
          {folder.children.map((child) => (
            <li key={child.name} className="relative flex items-baseline justify-between gap-4 overflow-clip py-0.5 pl-3 text-note text-soft">
              <span aria-hidden="true" className="folder-bar" style={{ transform: `scaleX(${child.gb / folder.gb})` }} />
              <span className="relative min-w-0 truncate font-mono text-code">{child.name}</span>
              <span className="relative shrink-0 pr-2 font-mono text-code text-ink">{formatGb(child.gb, locale)}</span>
            </li>
          ))}
        </ul>
        {folder.note && <p className="mt-1.5 text-note leading-snug text-soft">{folder.note}</p>}
      </div>

      <div data-quiet="" className="disk-run">
        <p className="disk-reading">
          <span data-count="time" className="font-mono font-bold tabular-nums">
            {machine.scan}
          </span>
          <span data-count="place" className="truncate text-note text-soft">
            {text.scanned}
          </span>
        </p>
        <button type="button" onClick={scan} className="cta min-h-12 justify-center max-sm:px-4">
          <Icon name="replay" /> {text.run}
        </button>
      </div>

      <dl data-quiet="" className="kpis">
        {kpis.map((kpi) => (
          <div key={kpi.label}>
            <dt>{kpi.label}</dt>
            <dd className="font-mono text-[1.125rem] leading-tight font-bold tracking-tight tabular-nums lg:text-[1.25rem]">{kpi.value}</dd>
            <dd className="text-note leading-snug text-mute">{kpi.note}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
