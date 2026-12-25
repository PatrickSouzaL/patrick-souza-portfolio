import type { CSSProperties } from "react";
import { Icon } from "@/components/icon";
import type { DemoData, Ui } from "@/content/dictionary";
import type { DemoJob } from "@/content/trampo-demo";
import { fill } from "@/lib/fill";
import { OutcomeMark } from "./outcome-mark";

const signed = (points: number) => (points > 0 ? `+${points}` : String(points).replace("-", "−"));

/** O trecho da barra que cada linha da conta ocupa. Quem tira pontos aparece sobre o pedaço que tirou. */
function segments(job: DemoJob) {
  let sum = 0;
  return job.breakdown.map(([dimension, , points]) => {
    const from = Math.max(Math.min(sum, sum + points), 0);
    sum += points;
    return { dimension, from, size: Math.abs(points), loss: points < 0 };
  });
}

interface ExtensionPopupProps {
  outcomes: DemoData["outcomes"];
  text: Ui["demo"];
  job: DemoJob;
  pointed: string | null;
}

/** O popup da extensão, na largura real de 390px, com os textos e as cores do produto. É o único bloco claro da seção. */
export function ExtensionPopup({ outcomes, text, job, pointed }: ExtensionPopupProps) {
  return (
    <div className="trampo-ui mx-auto w-full max-w-[24.375rem] p-(--pad) text-base leading-normal" style={{ "--total": job.breakdown.length } as CSSProperties}>
      <div className="flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1">
        <p className="flex items-center gap-2 text-[1.125rem] leading-tight font-semibold">
          <span aria-hidden="true" className="ui-logo">
            T
          </span>
          Trampo
        </p>
        <p className="ui-muted">{fill(text.read, { count: job.text.length })}</p>
      </div>

      <div className="ui-card mt-(--step) p-(--pad)">
        <p className="font-semibold">{job.title}</p>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <p>
            <span data-score="" className="inline-block min-w-[2ch] font-mono text-[3rem] leading-none font-bold tracking-tight tabular-nums">
              {job.score}
            </span>
            <span className="ui-muted"> {text.outOf}</span>
          </p>
          <span data-verdict="" data-tone={job.tone} className="ui-pill">
            {job.verdict}
          </span>
        </div>
        <div aria-hidden="true" data-level={job.tone} className="ui-gauge mt-2">
          <div className="ui-meter">
            <span data-meter="" style={{ transform: `scaleX(${job.score / 100})` }} />
          </div>
          {segments(job).map(({ dimension, from, size, loss }, index) => (
            <span
              key={dimension}
              data-on={dimension === pointed}
              data-loss={loss}
              className="ui-segment"
              style={{ left: `${from}%`, width: `${size}%`, "--ordem": index } as CSSProperties}
            />
          ))}
        </div>
        <div key={job.id} className="enter mt-2 space-y-1.5">
          <p>{job.summary}</p>
          {job.dealBreaker && (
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
        <dl className="mt-1">
          {job.breakdown.map(([dimension, outcome, points], index) => (
            <div
              key={dimension}
              data-row={dimension}
              data-peek={dimension === pointed}
              className="ui-row flex items-center gap-2 py-(--line)"
              style={{ "--ordem": index } as CSSProperties}
            >
              <dt className="mr-auto flex items-center gap-2">
                <OutcomeMark outcome={outcome} />
                {dimension}
              </dt>
              <dd className="ui-muted text-right">{outcomes[outcome]}</dd>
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
