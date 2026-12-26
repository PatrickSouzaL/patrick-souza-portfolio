"use client";

import { type CSSProperties, type PointerEvent, type ReactNode, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Fold } from "@/components/fold";
import { Icon } from "@/components/icon";
import { Pager } from "@/components/pager";
import type { DemoData, Ui } from "@/content/dictionary";
import { fill } from "@/lib/fill";
import { fly } from "@/lib/fly";
import { isStill, MICRO, Sequence } from "@/lib/motion";
import { type CriterionId, type Dimension, rateJob, type Result, segments, type Setting, startingSettings } from "@/lib/scoring";
import { notice, signal } from "@/lib/system";
import { useFitHeight } from "@/lib/use-fit-height";
import { useMedia } from "@/lib/use-media";
import { useSignature } from "@/lib/use-signature";
import { wave } from "@/lib/wave";
import { CriteriaPanel } from "./criteria-panel";
import { ExtensionPopup } from "./extension-popup";
import { JobPage } from "./job-page";
import { PINNED, useStory } from "./use-story";

const MAX_RUNS = 5;
/** A nota sobe pelas somas parciais: tempo para o olho acompanhar as nove linhas. */
const CLIMB = 1300;
const NUDGE = 480;
const READING = 1900;

const JOB = 1;

const signed = (points: number) => (points > 0 ? `+${points}` : String(points).replace("-", "−"));
const pointsOf = (result: Result, dimension: Dimension) => result.lines.find((line) => line.dimension === dimension)!.points;
/** O elemento, se ele está na tela e abaixo do menu. */
function visible(node: Element | null | undefined) {
  const box = node?.getBoundingClientRect();
  return node && box && box.width > 0 && box.bottom > 72 && box.top < innerHeight ? node : null;
}

/** Onde cada parte encosta na margem. Em tela larga a última não chega lá: vale o fim da rolagem. */
function stops(list: HTMLElement) {
  const inset = parseFloat(getComputedStyle(list).scrollPaddingLeft) || 0;
  const end = list.scrollWidth - list.clientWidth;
  return Array.from(list.children, (item) => Math.min((item as HTMLElement).offsetLeft - inset, end));
}

/** O que provocou a conta nova. */
type Cause = { kind: "vaga"; from: Element | null } | { kind: "volta" } | { kind: "criterio"; id: CriterionId; dimension: Dimension; before: Result };

interface TrampoDemoProps {
  demo: DemoData;
  text: Ui["demo"];
  title: string;
}

/**
 * O produto como brinquedo: a pessoa mexe nos critérios e nos pesos, e a nota da vaga é refeita na hora, com as regras
 * do produto. No computador a cena fica presa e a rolagem conta os três passos em volta do anel de nota, que é o fundo
 * vivo da página. No celular o anel fica logo acima das vagas, e as três partes são um carrossel de deslizar, com a nota
 * sempre à vista na barra.
 */
export default function TrampoDemo({ demo, text, title }: TrampoDemoProps) {
  const { jobs, parts, replay, steps } = demo;
  const group = useId();
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLOListElement>(null);
  const sequence = useRef(new Sequence());
  const cause = useRef<Cause | null>(null);
  const [selected, setSelected] = useState(jobs[0].id);
  const [settings, setSettings] = useState(startingSettings);
  const [runs, setRuns] = useState(1);
  const [step, setStep] = useState(0);
  const [pointed, setPointed] = useState<Dimension | null>(null);
  const pinned = useMedia(PINNED);
  const sideBySide = useMedia("(min-width: 80rem)", true);
  const job = jobs.find((item) => item.id === selected) ?? jobs[0];
  const result = useMemo(() => rateJob(job.facts, settings), [job, settings]);
  const shown = useRef(result.score);
  const changed = settings !== startingSettings;
  const story = useStory(stage, { onStep: setStep, onRead: scan });
  useFitHeight(track, step, !sideBySide && !pinned);

  const find = (selector: string) => root.current?.querySelector(selector);
  /** Para onde os pacotes viajam: o mostrador que estiver à vista. */
  const goal = () => visible(find(".demo-hud [data-score]")) ?? visible(find(".demo-bar [data-score]")) ?? visible(find(".trampo-ui [data-score]"));

  const preview = (index: number) => root.current?.querySelectorAll<HTMLElement>(".demo-panel > div")[index];

  /** Quem aponta a vaga ou a extensão, ou toca nelas, faz uma onda. Nos critérios não: ali a mão está trabalhando. */
  function ripple(event: PointerEvent<HTMLElement>, index: number) {
    const node = preview(index);
    if (index < JOB || !node) return;
    const box = node.getBoundingClientRect();
    wave(node, { x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height, force: 26 });
  }

  /** Escreve uma nota intermediária em todos os mostradores, na barra e no anel do fundo. */
  function write(value: number) {
    const score = Math.round(value);
    if (score !== shown.current) {
      shown.current = score;
      for (const node of root.current?.querySelectorAll("[data-score]") ?? []) if (node.firstChild) node.firstChild.nodeValue = String(score);
    }
    const meter = find("[data-meter]") as HTMLElement | null;
    if (meter) meter.style.transform = `scaleX(${value / 100})`;
    signal("score", value / 100);
  }

  /** Uma passada nova assume do ponto em que a anterior parou, sem saltar para o fim dela. */
  function start() {
    const from = shown.current;
    sequence.current.stop();
    write(from);
    return (sequence.current = new Sequence());
  }

  /** A nota sobe linha a linha, e cada linha da conta acende quando entra na soma. */
  function climb(run: Sequence) {
    let sum = 0;
    const sums = [0, ...result.lines.map(({ points }) => (sum += points))];
    const beat = CLIMB / result.lines.length;
    result.lines.forEach(({ dimension }, index) => {
      const row = find(`[data-row="${dimension}"]`);
      const { left = -1, right = 0 } = row?.getBoundingClientRect() ?? {};
      if (!row || right <= 0 || left >= innerWidth) return;
      run.add([...row.querySelectorAll<HTMLElement>("[data-mark], [data-points]")], [{ opacity: 0, transform: "scale(1.5)" }, { opacity: 1, transform: "none" }], { at: index * beat, duration: MICRO * 2 });
    });
    run.count(CLIMB, (progress) => {
      const at = progress * (sums.length - 1);
      const index = Math.min(Math.floor(at), sums.length - 2);
      const partial = sums[index]! + (sums[index + 1]! - sums[index]!) * (at - index);
      write(progress === 1 ? result.score : Math.min(Math.max(partial, 0), 100));
    });
  }

  function settle() {
    sequence.current.stop();
    write(result.score);
  }

  useSignature(root, { play: () => climb(start()), margin: 45 });

  // Mudou a vaga ou um critério: a conta nova parte do número que está na tela.
  useLayoutEffect(() => {
    const why = cause.current;
    cause.current = null;
    root.current?.removeAttribute("data-signature");
    if (!why || isStill()) return settle();
    const run = start();
    const target = goal();
    if (why.kind === "volta") return climb(run);
    if (why.kind === "vaga") {
      notice(fill(text.arrived, { score: result.score }));
      // A vaga troca de uma vez: a onda passa pelo painel no mesmo instante e leva o corte junto.
      wave(preview(step), { y: 0.06, force: 52, duration: 720 });
      const arrival = why.from && target ? fly(why.from, target, { count: 9, duration: 780, bend: 0.3 }) : Promise.resolve();
      void arrival.then(() => sequence.current === run && climb(run));
      return;
    }
    const delta = pointsOf(result, why.dimension) - pointsOf(why.before, why.dimension);
    const rule = visible(find(`[data-criterion="${why.id}"] .rule`));
    if (delta !== 0 && rule && target) void fly(rule, target, { label: signed(delta), tone: delta < 0 ? "bad" : "good", count: 2, duration: 560 });
    const from = shown.current;
    run.count(NUDGE, (progress) => write(from + (result.score - from) * (1 - (1 - progress) ** 3)));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só um resultado novo refaz a conta
  }, [result]);

  useEffect(() => () => sequence.current.stop(), []);

  // Apontar um critério faz saltar do anel os pinos que ele deu ou tirou.
  useEffect(() => {
    const segment = segments(result.lines).find(({ dimension, size }) => dimension === pointed && size > 0);
    signal("arc", segment ? { from: segment.from / 100, to: (segment.from + segment.size) / 100, loss: segment.loss } : null);
  }, [pointed, result]);

  /** A extensão lendo a página: a luz desce, e cada trecho lido manda um pacote para a nota. */
  function scan(progress: number) {
    const page = find(".job-window") as HTMLElement | null;
    const reader = page?.querySelector<HTMLElement>(".reader");
    if (!page || !reader) return;
    const line = progress * page.offsetHeight;
    reader.style.transform = `translateY(${line}px)`;
    reader.style.opacity = progress > 0.01 && progress < 0.99 ? "1" : "0";
    for (const block of page.querySelectorAll<HTMLElement>("[data-fact], [data-blocked]")) {
      const done = block.offsetTop + block.offsetHeight * 0.7 < line;
      if (done === block.hasAttribute("data-read")) continue;
      block.toggleAttribute("data-read", done);
      const target = goal();
      if (done && target && block.hasAttribute("data-fact")) void fly(block, target, { count: 2, duration: 700 });
    }
  }

  // No carrossel quem dispara a leitura é chegar à página da vaga.
  useEffect(() => {
    if (pinned || sideBySide || step !== JOB || isStill()) return;
    const run = new Sequence();
    run.count(READING, scan);
    return () => run.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- uma leitura por vaga
  }, [step, selected, pinned, sideBySide]);

  function goTo(index: number) {
    if (story.current) return story.current.go(index);
    const list = track.current;
    if (list) list.scrollTo({ left: stops(list)[index], behavior: isStill() ? "instant" : "smooth" });
  }

  function follow() {
    const list = track.current;
    if (!list || pinned) return;
    const distances = stops(list).map((stop) => Math.abs(stop - list.scrollLeft));
    setStep(distances.indexOf(Math.min(...distances)));
  }

  function again() {
    setRuns((count) => count + 1);
    if (!isStill()) climb(start());
  }

  function choose(id: string, from: Element | null) {
    cause.current = { kind: "vaga", from };
    setSelected(id);
    setRuns(1);
  }

  function change(id: CriterionId, setting: Setting) {
    const dimension = demo.criteria.find((item) => item.id === id)?.dimension ?? "salario";
    cause.current = { kind: "criterio", id, dimension, before: result };
    setSettings({ ...settings, [id]: setting });
    setRuns(1);
  }

  function restore() {
    cause.current = { kind: "volta" };
    setSettings(startingSettings);
  }

  /** Vale para as linhas dos dois lados: o critério no portal e a linha da conta na extensão. */
  function point(event: PointerEvent) {
    const row = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-dimension], [data-row]") : null;
    setPointed((row?.dataset.dimension ?? row?.dataset.row ?? null) as Dimension | null);
  }

  const visuals: readonly ReactNode[] = [
    <CriteriaPanel key="criterios" demo={demo} text={text} settings={settings} result={result} pointed={pointed} onChange={change} />,
    <JobPage key="vaga" text={text} job={job} />,
    <div key="nota">
      <ExtensionPopup demo={demo} text={text} job={job} result={result} pointed={pointed} />
      <p className="mt-4 text-control text-soft">
        <strong className="text-ink">{text.decided}</strong> {job.route}
      </p>
    </div>,
  ];

  const reset = changed && (
    <button type="button" onClick={restore} className="text-link tap text-control">
      {text.reset}
    </button>
  );

  return (
    <figure ref={root} data-pointed={pointed ?? undefined} onPointerOver={point} onPointerLeave={(event) => event.pointerType === "mouse" && setPointed(null)}>
      <div ref={stage} data-lead="" data-step={step} className="demo-stage">
        <div data-warm="" className="demo-frame" onFocus={(event) => story.current?.reveal(event.target)}>
          <div className="demo-head">
            <h3 data-quiet="" className="demo-title display-3">
              {title}
            </h3>
            {/* No celular a pergunta fica ao lado do anel. O nome do grupo continua sendo a legenda. */}
            <p aria-hidden="true" data-quiet="" className="demo-ask">
              {text.choose}
            </p>
          </div>
          <fieldset data-quiet="" className="demo-pick">
            <legend className="mb-2 text-base font-semibold">{text.choose}</legend>
            <div className="demo-jobs">
              {jobs.map((item) => (
                <label key={item.id} className="choice justify-between gap-3">
                  <input type="radio" name={group} value={item.id} checked={item.id === job.id} onChange={(event) => choose(item.id, event.target.closest("label"))} />
                  {item.label}
                  <span className="font-mono font-bold tabular-nums">{rateJob(item.facts, settings).score}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div role="group" aria-label={text.parts} className="demo-bar">
            {parts.map((part, index) => (
              <button key={part} type="button" aria-current={index === step} onClick={() => goTo(index)} className="choice flex-1 justify-center gap-1.5 px-1.5 font-semibold">
                {part}
                {index === parts.length - 1 && (
                  <span data-score="" className="min-w-[2ch] font-mono font-bold tabular-nums">
                    {result.score}
                  </span>
                )}
              </button>
            ))}
            <button type="button" onClick={again} className="choice w-11 justify-center px-0">
              <Icon name="replay" />
              <span className="sr-only">{replay.label}</span>
            </button>
            <Pager row={track} count={parts.length} className="demo-pager" />
          </div>

          {/* O mostrador fica dentro do anel de cem pinos do fundo, que acende na mesma conta. */}
          <div className="demo-hud">
            <div data-anchor={pinned ? "" : "solta"} className="hud-ring" style={{ "--score": `${result.score}%` } as CSSProperties}>
              <p aria-hidden="true" data-quiet="0.86">
                <span data-score="" className="hud-score">
                  {result.score}
                </span>
                <span className="block text-note text-soft">{text.outOf}</span>
              </p>
              <p aria-hidden="true" key={result.band} data-tone={result.fatal || result.band === "foge" ? "bad" : result.score >= 75 ? "good" : "plain"} className="hud-verdict enter">
                {demo.report.labels[result.band]}
              </p>
            </div>
            {/* Cada execução deixa a nota que deu. Mesma vaga, mesma nota. */}
            <div className="hud-tools">
              <button type="button" onClick={again} className="quiet-button min-h-11 bg-obsidian-950/80 px-4 text-control font-semibold text-ink">
                <Icon name="replay" /> {replay.label}
              </button>
              {reset}
              <p aria-hidden="true" className="flex gap-2.5 font-mono font-bold">
                {Array.from({ length: Math.min(runs, MAX_RUNS) }, (_, order) => (
                  <span key={Math.max(runs - MAX_RUNS, 0) + order} className="enter">
                    {result.score}
                  </span>
                ))}
              </p>
            </div>
          </div>
          <span aria-hidden="true" className="demo-rail">
            <span />
          </span>

          {/* Enquanto é carrossel, também rola pelas setas do teclado. */}
          <ol ref={track} onScroll={follow} aria-label={parts.join(", ")} tabIndex={sideBySide ? undefined : 0} className="demo-track">
            {steps.map((item, index) => (
              <li key={item.title}>
                <div data-quiet="" data-on={index === step} className="demo-step">
                  <h4 className="display-3">
                    {pinned ? (
                      <button type="button" aria-current={index === step ? "step" : undefined} onClick={() => goTo(index)}>
                        <span className="mr-2.5 font-mono text-mute">{index + 1}</span>
                        {item.title}
                      </button>
                    ) : (
                      <>
                        <span className="mr-2.5 font-mono text-mute">{index + 1}</span>
                        {item.title}
                      </>
                    )}
                  </h4>
                  <p className="mt-1 text-base leading-normal text-soft">{item.text}</p>
                </div>
                <div
                  data-quiet=""
                  onPointerEnter={(event) => event.pointerType === "mouse" && ripple(event, index)}
                  onPointerDown={(event) => ripple(event, index)}
                  className="demo-panel"
                >
                  <div className="min-w-0">{visuals[index]}</div>
                </div>
              </li>
            ))}
          </ol>
          <div className="demo-reset">{reset}</div>
        </div>
      </div>
      <p className="sr-only" aria-live="polite">
        {fill(text.result, { score: result.score, verdict: demo.report.labels[result.band] })}
      </p>
      <figcaption data-quiet="" className="prose-line mt-2 text-control leading-normal text-mute lg:mt-3">
        <Fold bare title={text.source}>
          <p className="pb-4 lg:pb-0">
            {replay.note} {demo.note}
          </p>
        </Fold>
      </figcaption>
    </figure>
  );
}
