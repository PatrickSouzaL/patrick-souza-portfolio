"use client";

import { type CSSProperties, useRef, useState } from "react";
import { Icon } from "@/components/icon";
import { Stamp } from "@/components/stamp";
import type { ApprovalQueue, FlowStep, Ui } from "@/content/dictionary";
import { useScene } from "@/lib/ambient";
import { fill } from "@/lib/fill";
import { formatCents, formatDay } from "@/lib/format";
import type { Locale } from "@/lib/locale";
import { useSignature } from "@/lib/use-signature";

const NONE = -1;

interface ApprovalFlowProps {
  queue: ApprovalQueue;
  steps: readonly FlowStep[];
  text: Ui["flow"];
  locale: Locale;
}

/**
 * O caminho de um valor no LançaQi: cada camada desconfia da anterior, e só depois da última a despesa é carimbada.
 * `run` zero é o que veio no HTML, com tudo pronto. A cada aprovação o pulso e o carimbo são remontados, e o CSS
 * cuida da sequência. Entre uma e outra, um pulso percorre as camadas sem parar, enquanto o bloco está em cena.
 */
export default function ApprovalFlow({ queue, steps, text, locale }: ApprovalFlowProps) {
  const { items } = queue;
  const last = items.length - 1;
  const root = useRef<HTMLDivElement>(null);
  const [front, setFront] = useState(0);
  const [run, setRun] = useState(0);
  const [rule, setRule] = useState(NONE);
  const done = front === last;
  const current = items[front]!;

  useSignature(root, { play: () => setRun(1) });
  useScene(root);

  function advance() {
    setFront(done ? 0 : front + 1);
    setRun((count) => count + 1);
  }

  return (
    <div ref={root} data-run={run > 0} data-ambient="ilha" className="approval">
      <div className="flow">
        <span aria-hidden="true" className="flow-track">
          <span key={run} className="flow-light" />
          {/* A cada aprovação o laço recomeça depois do pulso dela: nunca há dois no mesmo trilho. */}
          <span key={`laco-${run}`} className="ambient">
            <span className="flow-light flow-loop" />
          </span>
        </span>
        <ol>
          {steps.map((step, index) => (
            <li key={step.layer} data-rule={index === rule} className="flow-step" style={{ "--passo": index } as CSSProperties}>
              <span aria-hidden="true" className="flow-node">
                <span key={run}>
                  <Icon name="check" className="size-4" />
                </span>
                <span key={`halo-${run}`} className="flow-halo" />
              </span>
              <p className="font-mono text-code text-mute">{step.layer}</p>
              <p className="text-[1.1875rem] leading-snug font-semibold lg:mt-1.5">{step.role}</p>
              <p className="mt-0.5 grid leading-normal lg:mt-1.5">
                <span className="flow-detail text-soft">{step.detail}</span>
                <span className="flow-rule">
                  <span className="sr-only"> </span>
                  {step.rule}
                </span>
              </p>
              <button type="button" aria-pressed={index === rule} onClick={() => setRule(index === rule ? NONE : index)} className="flow-key">
                <span className="sr-only">
                  {step.layer}: {queue.rule}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 lg:mt-9">
        <p className="font-semibold">
          {done ? (
            queue.empty
          ) : (
            <>
              {queue.title}: <span className="font-mono tabular-nums">{last - front}</span>
            </>
          )}
        </p>
        <button type="button" onClick={advance} className="quiet-button min-h-12 px-4 font-semibold max-sm:w-full max-sm:justify-center">
          <Icon name={done ? "replay" : "check"} /> {done ? queue.restart : queue.approve}
        </button>
      </div>

      <div className="queue">
        <ul style={{ "--frente": front } as CSSProperties}>
          {items.map((item, index) => (
            <li
              key={item.date + item.who + item.cents}
              data-place={index < front ? "saiu" : index === front ? "frente" : "fila"}
              aria-hidden={index < front || undefined}
              className="ticket"
            >
              <span className="flex items-baseline justify-between gap-3">
                <span className="truncate font-semibold">{item.who}</span>
                <span className="shrink-0 font-mono font-bold tabular-nums">{formatCents(item.cents, locale)}</span>
              </span>
              <span className="ticket-detail flex flex-wrap items-baseline gap-x-2.5 text-base leading-snug text-mute">
                {item.kind}
                <span className="font-mono text-code">{formatDay(item.date, locale)}</span>
              </span>
              {index === front && (
                <span key={run} className="ticket-stamp">
                  <Stamp>{queue.stamp}</Stamp>
                </span>
              )}
            </li>
          ))}
        </ul>
      </div>
      <p className="sr-only" aria-live="polite">
        {run > 1 &&
          `${fill(text.approved, { who: current.who, value: formatCents(current.cents, locale) })} ${done ? queue.empty : fill(text.left, { count: last - front })}`}
      </p>
    </div>
  );
}
