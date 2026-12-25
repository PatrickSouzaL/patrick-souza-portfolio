"use client";

import { type PointerEvent, type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Icon } from "@/components/icon";
import type { DemoData, Ui } from "@/content/dictionary";
import type { DemoJob } from "@/content/trampo-demo";
import { useScene } from "@/lib/ambient";
import { fill } from "@/lib/fill";
import { EASE, isStill, MICRO, Sequence, SIGNATURE } from "@/lib/motion";
import { useMedia } from "@/lib/use-media";
import { useSignature } from "@/lib/use-signature";
import { CriteriaPanel } from "./criteria-panel";
import { ExtensionPopup } from "./extension-popup";
import { FactWires } from "./fact-wires";
import { JobPage } from "./job-page";

const MAX_RUNS = 5;
/** Critérios que chegam juntos acendem em fila, com este intervalo em milissegundos. */
const ROW_STEP = 90;

/** A nota é a soma dos pontos, refeita a cada execução. O teste confere que ela bate com a do produto. */
const totals = (job: DemoJob) => {
  let sum = 0;
  return job.breakdown.map(([, , points]) => (sum += points));
};

/** Onde cada parte encosta na margem. Em tela larga a última não chega lá: vale o fim da rolagem. */
function stops(list: HTMLElement) {
  const inset = parseFloat(getComputedStyle(list).scrollPaddingLeft) || 0;
  const end = list.scrollWidth - list.clientWidth;
  return Array.from(list.children, (item) => Math.min((item as HTMLElement).offsetLeft - inset, end));
}

/**
 * O produto em três partes: o que a pessoa procura, a vaga e a nota. Ao entrar na tela, ou a cada nova execução, a nota
 * passa pelas somas parciais até chegar ao valor que já está no HTML. Os critérios acendem conforme a rolagem chega
 * neles, e apontar um deles mostra na barra o pedaço da nota que ele deu.
 */
export default function TrampoDemo({ demo, text }: { demo: DemoData; text: Ui["demo"] }) {
  const { jobs, parts, replay, steps } = demo;
  const group = useId();
  const root = useRef<HTMLElement>(null);
  const track = useRef<HTMLOListElement>(null);
  const sequence = useRef(new Sequence());
  const mounted = useRef(false);
  const [selected, setSelected] = useState(jobs[0].id);
  const [runs, setRuns] = useState(1);
  const [slide, setSlide] = useState(0);
  const [pointed, setPointed] = useState<string | null>(null);
  const sideBySide = useMedia("(min-width: 80rem)", true);
  const job = jobs.find((item) => item.id === selected) ?? jobs[0];
  useScene(root);

  /** Na primeira vez quem acende os critérios é a rolagem. Depois, eles acendem junto com a conta. */
  function play(first = false) {
    sequence.current.stop();
    track.current?.removeAttribute("data-signature");
    const box = root.current;
    if (!box) return;
    // Encerrar a passada anterior deixa nela a nota da vaga antiga: vale a da vaga atual, em todos os lugares.
    for (const node of box.querySelectorAll("[data-score]")) if (node.textContent !== String(job.score)) node.textContent = String(job.score);
    if (!first) for (const row of box.querySelectorAll("[data-wait]")) row.removeAttribute("data-wait");
    if (isStill()) return;
    const run = (sequence.current = new Sequence());
    const sums = totals(job);
    const beat = (SIGNATURE - MICRO) / sums.length;
    // No carrossel, o que está fora da tela já fica no estado final: animar o que ninguém vê custa a rolagem.
    const inView = (selector: string) =>
      [...box.querySelectorAll<HTMLElement>(selector)].filter((node) => {
        const { left, right } = node.getBoundingClientRect();
        return right > 0 && left < innerWidth;
      });
    const light: Keyframe[] = [{ opacity: 0 }, { opacity: 1 }];
    const order = job.breakdown.map(([dimension]) =>
      inView(`[data-row="${dimension}"] :is([data-mark], [data-points])${first ? "" : `, [data-dimension="${dimension}"] [data-mark]`}`),
    );
    const verdict = inView("[data-verdict]");
    const meter = inView("[data-meter]");
    const scores = inView("[data-score]").map((node) => node.firstChild);

    order.forEach((signals, index) => run.add(signals, light, { at: index * beat, duration: MICRO }));
    run.add(verdict, light, { at: SIGNATURE - MICRO, duration: MICRO });
    run.add(
      meter,
      [0, ...sums].map((sum) => ({ transform: `scaleX(${Math.max(sum, 0) / 100})`, easing: EASE })),
      { duration: SIGNATURE - MICRO, easing: "linear" },
    );
    run.count(SIGNATURE - MICRO, (progress) => {
      const step = Math.min(Math.floor(progress * sums.length), sums.length - 1);
      const from = sums[step - 1] ?? 0;
      const share = progress === 1 ? 1 : progress * sums.length - step;
      for (const score of scores) if (score) score.nodeValue = String(Math.round(from + (sums[step]! - from) * share));
    });
  }

  useSignature(track, { play: () => play(true), margin: 38 });

  useEffect(() => {
    const list = track.current;
    if (!list || isStill()) return;
    const rows = list.querySelectorAll(".criterion");
    let armed = false;
    const observer = new IntersectionObserver(
      (entries) => {
        if (armed) {
          entries
            .filter((entry) => entry.isIntersecting)
            .forEach(({ target }, order) => {
              observer.unobserve(target);
              setTimeout(() => target.removeAttribute("data-wait"), order * ROW_STEP);
            });
          return;
        }
        // A primeira resposta traz as linhas já medidas, sem forçar o navegador a diagramar a página de novo.
        armed = true;
        if (entries[0]!.boundingClientRect.top < innerHeight) observer.disconnect();
        else for (const row of rows) row.setAttribute("data-wait", "");
      },
      // Sem limite para cima: quem salta por cima da lista não deixa critério apagado para trás.
      { rootMargin: "99999px 0px -18% 0px" },
    );
    for (const row of rows) observer.observe(row);
    return () => {
      observer.disconnect();
      for (const row of rows) row.removeAttribute("data-wait");
    };
  }, []);

  // Trocou a vaga: a conta roda de novo antes de a tela mostrar o resultado pronto.
  useLayoutEffect(() => {
    if (mounted.current) play();
    mounted.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só a troca de vaga reinicia a conta
  }, [selected]);

  useEffect(() => () => sequence.current.stop(), []);

  function goTo(index: number) {
    const list = track.current;
    if (list) list.scrollTo({ left: stops(list)[index], behavior: isStill() ? "instant" : "smooth" });
  }

  function follow() {
    const list = track.current;
    if (!list) return;
    const distances = stops(list).map((stop) => Math.abs(stop - list.scrollLeft));
    setSlide(distances.indexOf(Math.min(...distances)));
  }

  function again() {
    setRuns((count) => count + 1);
    play();
  }

  /** Vale para as linhas dos dois lados: o critério no portal e a linha da conta na extensão. */
  function point(event: PointerEvent) {
    const row = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-dimension], [data-row]") : null;
    setPointed(row?.dataset.dimension ?? row?.dataset.row ?? null);
  }

  const visuals: readonly ReactNode[] = [
    <CriteriaPanel key="criterios" demo={demo} text={text} job={job} pointed={pointed} />,
    <JobPage key="vaga" text={text} job={job} />,
    <div key="nota" className="popup-lift">
      <ExtensionPopup outcomes={demo.outcomes} text={text} job={job} pointed={pointed} />
      <FactWires key={job.id} job={job} />
    </div>,
  ];

  return (
    <figure
      ref={root}
      data-ambient="ilha"
      data-slide={slide}
      data-pointed={pointed ?? undefined}
      onPointerOver={point}
      onPointerLeave={(event) => event.pointerType === "mouse" && setPointed(null)}
    >
      <div className="items-end justify-between gap-6 xl:flex">
        <fieldset>
          <legend className="mb-2 font-semibold">{text.choose}</legend>
          <div className="grid gap-2 lg:flex lg:flex-wrap">
            {jobs.map((item) => (
              <label key={item.id} className="choice min-h-12 justify-between gap-4">
                <input
                  type="radio"
                  name={group}
                  value={item.id}
                  checked={item.id === job.id}
                  onChange={() => {
                    setSelected(item.id);
                    setRuns(1);
                  }}
                />
                {item.label}
                <span className="font-mono font-bold tabular-nums">{item.score}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {/* Cada execução deixa a nota que deu. Mesma vaga, mesma nota. */}
        <div className="flex items-center gap-4 max-xl:hidden">
          <p aria-hidden="true" className="flex gap-2.5 font-mono font-bold">
            {Array.from({ length: Math.min(runs, MAX_RUNS) }, (_, order) => (
              <span key={Math.max(runs - MAX_RUNS, 0) + order} className="enter">
                {totals(job).at(-1)}
              </span>
            ))}
          </p>
          <button type="button" onClick={again} className="quiet-button min-h-12 px-4 text-base font-semibold text-ink">
            <Icon name="replay" /> {replay.label}
          </button>
        </div>
      </div>

      <div role="group" aria-label={text.parts} className="demo-bar">
        {parts.map((part, index) => (
          <button key={part} type="button" aria-current={index === slide} onClick={() => goTo(index)} className="choice flex-1 justify-center gap-1.5 px-1.5 font-semibold">
            {part}
            {index === parts.length - 1 && (
              <span data-score="" className="min-w-[2ch] font-mono font-bold tabular-nums">
                {job.score}
              </span>
            )}
          </button>
        ))}
        <button type="button" onClick={again} className="choice w-11 justify-center px-0">
          <Icon name="replay" />
          <span className="sr-only">{replay.label}</span>
        </button>
        <span aria-hidden="true" className="ambient bar-wire">
          <span className="bar-run">
            <span className="spark" />
          </span>
        </span>
      </div>

      {/* Enquanto é carrossel, também rola pelas setas do teclado. */}
      <ol ref={track} onScroll={follow} aria-label={parts.join(", ")} tabIndex={sideBySide ? undefined : 0} className="demo-track">
        {steps.map((step, index) => (
          <li key={step.title}>
            <div className="relative">
              <h4 className="display-3">
                <span className="mr-2.5 font-mono text-mute">{index + 1}</span>
                {step.title}
              </h4>
              {index < steps.length - 1 && <Icon name="arrow" className="absolute top-1.5 -right-7 size-5 text-mute max-xl:hidden" />}
              <p className="mt-1 leading-normal text-soft">{step.text}</p>
            </div>
            <div className="min-w-0">{visuals[index]}</div>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-base text-soft">
        <strong className="text-ink">{text.decided}</strong> {job.route}
      </p>
      <p className="sr-only" aria-live="polite">
        {fill(text.result, { score: job.score, verdict: job.verdict })}
      </p>
      <figcaption className="mt-1.5 max-w-[88ch] text-base text-mute">
        {replay.note} {demo.note}
      </figcaption>
    </figure>
  );
}
