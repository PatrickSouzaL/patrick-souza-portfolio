import { type CSSProperties, useLayoutEffect, useRef } from "react";
import { Icon } from "@/components/icon";
import type { DemoData, Ui } from "@/content/dictionary";
import { type DemoJob, tones } from "@/content/trampo-demo";
import { fill } from "@/lib/fill";
import { EASE, isStill, REVEAL } from "@/lib/motion";
import { type Dimension, type Result, segments, summarize } from "@/lib/scoring";
import { OutcomeMark } from "./outcome-mark";

const signed = (points: number) => (points > 0 ? `+${points}` : String(points).replace("-", "−"));

interface ExtensionPopupProps {
  demo: DemoData;
  text: Ui["demo"];
  job: DemoJob;
  result: Result;
  pointed: Dimension | null;
}

/** O popup da extensão, na largura real de 390px, com os textos e as cores do produto. É o único bloco claro da seção. */
export function ExtensionPopup({ demo, text, job, result, pointed }: ExtensionPopupProps) {
  const rows = useRef<HTMLDListElement>(null);
  const places = useRef(new Map<string, number>());
  const tone = tones[result.band];

  // A conta vem ordenada: quando a ordem muda, cada linha desliza do lugar antigo para o novo.
  useLayoutEffect(() => {
    const next = new Map<string, number>();
    for (const row of rows.current?.children ?? []) {
      const { row: name = "" } = (row as HTMLElement).dataset;
      const top = (row as HTMLElement).offsetTop;
      const before = places.current.get(name);
      next.set(name, top);
      if (before !== undefined && before !== top && !isStill()) row.animate([{ transform: `translateY(${before - top}px)` }, { transform: "none" }], { duration: REVEAL, easing: EASE });
    }
    places.current = next;
  }, [result]);

  return (
    <div className="trampo-ui mx-auto w-full max-w-[24.375rem] p-(--pad) text-control leading-normal" style={{ "--total": result.lines.length } as CSSProperties}>
      <div className="flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1">
        <p className="flex items-center gap-2 text-base leading-tight font-semibold">
          <span aria-hidden="true" className="ui-logo">
            T
          </span>
          Trampo
        </p>
        <p className="ui-muted text-label">{fill(text.read, { count: job.text.length })}</p>
      </div>

      <div className="ui-card mt-(--step) p-(--pad)">
        <p className="text-base leading-snug font-semibold">{job.title}</p>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <p>
            <span data-score="" className="inline-block min-w-[2ch] font-mono text-[2.25rem] leading-none font-bold tracking-tight tabular-nums">
              {result.score}
            </span>
            <span className="ui-muted"> {text.outOf}</span>
          </p>
          <span data-tone={tone} className="ui-pill">
            {demo.report.labels[result.band]}
          </span>
        </div>
        <div aria-hidden="true" data-level={tone} className="ui-gauge mt-2">
          <div className="ui-meter">
            <span data-meter="" style={{ transform: `scaleX(${result.score / 100})` }} />
          </div>
          {segments(result.lines).map(({ dimension, from, size, loss }) => (
            <span key={dimension} data-on={dimension === pointed} data-loss={loss} className="ui-segment" style={{ left: `${from}%`, width: `${size}%` }} />
          ))}
        </div>
        <div key={job.id} className="enter mt-2 space-y-1.5">
          <p className="text-base leading-normal">{summarize(demo.dimensions, demo.report, result)}</p>
          {result.fatal && (
            <p className="flex gap-2 font-semibold text-[var(--ui-bad)]">
              <Icon name="alert" className="mt-0.5 size-5" />
              {text.dealBreaker}
            </p>
          )}
          {job.warnings > 0 && (
            <p className="flex gap-2 font-semibold text-[var(--ui-warn)]">
              <Icon name="alert" className="mt-0.5 size-5" />
              {fill(job.warnings === 1 ? text.warning : text.warnings, { count: job.warnings })}
            </p>
          )}
        </div>
      </div>

      <div className="ui-card mt-(--step) p-(--pad)">
        <p className="font-semibold">{text.breakdown}</p>
        <dl ref={rows} className="mt-1">
          {result.lines.map(({ dimension, outcome, points }) => (
            <div key={dimension} data-row={dimension} data-peek={dimension === pointed} className="ui-row flex items-center gap-2 py-(--line)">
              <dt className="mr-auto flex items-center gap-2">
                <OutcomeMark outcome={outcome} />
                {demo.dimensions[dimension]}
              </dt>
              <dd className="ui-muted text-right text-note">{demo.outcomes[outcome]}</dd>
              <dd data-points="" className="w-8 shrink-0 text-right font-mono font-bold tabular-nums">
                {signed(points)}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
