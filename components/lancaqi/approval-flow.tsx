"use client";

import { type CSSProperties, type FormEvent, useRef, useState } from "react";
import { Icon } from "@/components/icon";
import { Sheen } from "@/components/sheen";
import { Stamp } from "@/components/stamp";
import { FrameStill } from "@/components/system/frame-still";
import type { ApprovalQueue, Attack, FlowStep, Ui } from "@/content/dictionary";
import { fill } from "@/lib/fill";
import { type Point, spot, travel } from "@/lib/fly";
import { formatCents, formatDay } from "@/lib/format";
import type { Locale } from "@/lib/locale";
import { isStill, Sequence } from "@/lib/motion";
import { notice, signal } from "@/lib/system";
import { useSignature } from "@/lib/use-signature";

const NONE = -1;
/** Quantas fichas aparecem empilhadas atrás da primeira. */
const DEEP = 3;
/** Quanto o carimbo fica à vista antes de a próxima ficha subir. */
const ADMIRE = 620;
const ROLL = 520;
/** A chamada direta à API não passa pelo servidor do site: vai por cima dele, até o banco. */
const SKIPPED = 1;
const FORGED = 500;

type Outcome = { attack: number; claimed: number } | null;

interface ApprovalFlowProps {
  queue: ApprovalQueue;
  steps: readonly FlowStep[];
  attacks: readonly Attack[];
  text: Ui["flow"];
  title: string;
  locale: Locale;
}

/**
 * O caminho de um valor no LançaQi, como brinquedo. As quatro camadas são placas: chegam empilhadas, e a rolagem as
 * separa (`data-pile`, em `lib/choreography.ts`). Aprovar tira a ficha da fila e manda o valor de camada em camada; no
 * computador cada camada é também um portão do fundo vivo, que acende quando ele passa. Tentar burlar a regra faz o
 * caminho parar na camada que barra, com a resposta que o sistema real daria.
 */
export default function ApprovalFlow({ queue, steps, attacks, text, title, locale }: ApprovalFlowProps) {
  const { items } = queue;
  const last = items.length - 1;
  const root = useRef<HTMLDivElement>(null);
  const total = useRef<HTMLElement>(null);
  const sequence = useRef(new Sequence());
  const trip = useRef<AbortController | null>(null);
  /** O que falta gravar da aprovação em curso, se a pessoa se adiantar. */
  const settle = useRef<(() => void) | null>(null);
  const desk = useRef({ front: 0, total: 0 });
  const [front, setFront] = useState(0);
  // O que vem no HTML é o caminho completo, com tudo conferido.
  const [passed, setPassed] = useState(steps.length);
  const [refused, setRefused] = useState(NONE);
  const [stamped, setStamped] = useState(false);
  const [blocked, setBlocked] = useState(0);
  const [outcome, setOutcome] = useState<Outcome>(null);
  const [forged, setForged] = useState(String(FORGED));
  const [rule, setRule] = useState(NONE);
  const [said, setSaid] = useState("");
  const done = front === last;
  const worth = items[0]!.cents;

  useSignature(root, { play: rehearse, margin: 40 });

  const node = (index: number) => root.current!.querySelectorAll(".flow-node")[index]!;

  /** Encerra o que estiver andando e libera o caminho. */
  function begin() {
    trip.current?.abort();
    settle.current?.();
    settle.current = null;
    sequence.current.stop();
    setRefused(NONE);
    setPassed(0);
    setOutcome(null);
    return (trip.current = new AbortController()).signal;
  }

  function reach(gate: number) {
    setPassed(gate + 1);
    signal("gate", gate);
  }

  /** Ao chegar na tela, os portões acendem um a um, sem mexer na fila. */
  function rehearse() {
    setPassed(0);
    steps.forEach((_, gate) => sequence.current.after(260 + gate * 260, () => reach(gate)));
  }

  function roll(from: number, to: number) {
    const target = total.current;
    if (!target) return;
    if (isStill()) target.textContent = formatCents(to, locale);
    else sequence.current.count(ROLL, (progress) => (target.textContent = formatCents(Math.round(from + (to - from) * (1 - (1 - progress) ** 3)), locale)));
  }

  async function approve() {
    const signalOff = begin();
    const { front: at, total: sum } = desk.current;
    if (at === last) {
      desk.current = { front: 0, total: 0 };
      setFront(0);
      setPassed(steps.length);
      setSaid("");
      roll(sum, 0);
      return;
    }
    const item = items[at]!;
    const value = formatCents(item.cents, locale);
    desk.current = { front: at + 1, total: sum + item.cents };
    const left = last - at - 1;
    settle.current = () => {
      if (total.current) total.current.textContent = formatCents(sum + item.cents, locale);
      setStamped(false);
      setPassed(steps.length);
      setFront(at + 1);
      setSaid(`${fill(text.approved, { who: item.who, value })} ${left === 0 ? queue.empty : fill(text.left, { count: left })}`);
    };
    const ticket = root.current!.querySelector('[data-place="frente"]')!;
    const arrived = await travel([ticket, ...steps.map((_, index) => node(index)), total.current!], {
      label: value,
      signal: signalOff,
      onReach: (stop) => {
        if (stop > 0 && stop <= steps.length) reach(stop - 1);
        if (stop === steps.length) setStamped(true);
        if (stop > steps.length) roll(sum, sum + item.cents);
      },
    });
    if (!arrived) return;
    notice(fill(text.noticeApproved, { value }));
    sequence.current.after(ADMIRE, () => {
      settle.current?.();
      settle.current = null;
    });
  }

  async function attempt(index: number, from: Element) {
    const attack = attacks[index]!;
    const claimed = Math.round(Math.min(Math.max(Number(forged) || 0, 0), 99_999) * 100);
    const signalOff = begin();
    const chip = attack.chip ?? formatCents(claimed, locale);
    // O valor inventado passa pelo site; as outras duas tentativas vão direto à API, por cima do servidor.
    const gates = Array.from({ length: attack.stop + 1 }, (_, gate) => gate);
    const direct = attack.chip !== null;
    const places: Array<Element | Point> = [from, ...gates.map((gate) => (direct && gate === SKIPPED ? spot(node(gate), 0, -150) : node(gate)))];
    const arrived = await travel(places, {
      label: chip,
      tone: "bad",
      fall: true,
      signal: signalOff,
      onReach: (stop) => {
        const gate = stop - 1;
        if (gate < 0 || (direct && gate === SKIPPED)) return;
        if (gate < attack.stop) return reach(gate);
        setPassed(gate);
        setRefused(gate);
        setOutcome({ attack: index, claimed });
        setBlocked((count) => count + 1);
        signal("refuse", gate);
        notice(fill(text.noticeBlocked, { layer: steps[gate]!.layer }));
      },
    });
    if (!arrived || attack.chip !== null) return;
    // No lugar do valor inventado, segue o que o servidor calculou.
    await travel(
      steps.slice(attack.stop).map((_, step) => node(attack.stop + step)),
      {
        label: formatCents(worth, locale),
        signal: signalOff,
        onReach: (stop) => {
          if (stop === 0) return;
          setRefused(NONE);
          reach(attack.stop + stop);
        },
      },
    );
  }

  const send = (index: number) => (event: { currentTarget: Element }) => void attempt(index, event.currentTarget);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void attempt(0, event.currentTarget);
  }

  const answer = outcome && attacks[outcome.attack]!;

  return (
    <div ref={root} data-lead="" data-warm="" className="gate-stage">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-3">
        <h3 data-quiet="" className="display-3">
          {title}
        </h3>
        <dl data-quiet="0.8" className="meters">
          <div>
            <dt>{text.total}</dt>
            <dd ref={total}>{formatCents(0, locale)}</dd>
          </div>
          <div>
            <dt>{text.blocked}</dt>
            <dd key={blocked} data-tone={blocked > 0 ? "bad" : undefined}>
              {blocked}
            </dd>
          </div>
        </dl>
      </div>

      <div className="flow">
        <FrameStill name="lancaqi" />
        <span aria-hidden="true" data-anchor="larga" className="flow-track" />
        <ol data-pile="" className="flow-pile">
          {steps.map((step, index) => (
            <li key={step.layer} data-tilts="" data-state={index === refused ? "barrou" : index < passed ? "passou" : "espera"} data-rule={index === rule} style={{ "--i": index } as CSSProperties} className="flow-step">
              <span aria-hidden="true" className="flow-node">
                <Icon name={index === refused ? "cross" : "check"} className="size-4" />
              </span>
              {/* A rolagem já pode ter separado as placas quando este código chega: o estilo dela fica. */}
              <div data-slab="" suppressHydrationWarning className="flow-slab">
                <div data-tilt="10" data-lean="4" data-quiet="0.9" className="tilt flow-text">
                  <p className="font-mono text-label text-mute">{step.layer}</p>
                  <p className="text-[1.125rem] leading-snug font-semibold">{step.role}</p>
                  <p className="flow-more">
                    <span className="flow-detail">{step.detail}</span> <span className="flow-rule">{step.rule}</span>
                  </p>
                  <Icon name="chevron" className="flow-chevron size-5" />
                  <Sheen />
                </div>
              </div>
              <button type="button" aria-pressed={index === rule} onClick={() => setRule(index === rule ? NONE : index)} className="flow-key">
                <span className="sr-only">
                  {step.layer}: {queue.rule}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>

      <div className="desk">
        <div data-quiet="" className="desk-part">
          <p className="font-semibold">
            {done ? (
              queue.empty
            ) : (
              <>
                {queue.title}: <span className="font-mono tabular-nums">{last - front}</span>
              </>
            )}
          </p>
          <div data-tilt="8" className="tilt">
            <ul className="stack">
              {items.map((item, index) => {
                const depth = index - front;
                return (
                  <li
                    key={item.date + item.who + item.cents}
                    data-place={depth < 0 ? "saiu" : depth === 0 ? "frente" : "fila"}
                    aria-hidden={depth < 0 || undefined}
                    className="ticket"
                    style={{ "--i": Math.min(depth, DEEP) } as CSSProperties}
                  >
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="truncate font-semibold">{item.who}</span>
                      <span className="shrink-0 font-mono text-[1.0625rem] font-bold tabular-nums">{formatCents(item.cents, locale)}</span>
                    </span>
                    <span className="flex flex-wrap items-baseline gap-x-2.5 text-note leading-snug text-mute">
                      {item.kind}
                      <span className="font-mono text-code">{formatDay(item.date, locale)}</span>
                    </span>
                    {depth === 0 && (stamped || done) && (
                      <span className="ticket-stamp">
                        <Stamp>{queue.stamp}</Stamp>
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
          <button type="button" onClick={approve} className="cta w-full justify-center sm:w-fit">
            <Icon name={done ? "replay" : "check"} /> {done ? queue.restart : queue.approve}
          </button>
        </div>

        <div data-quiet="" className="desk-part">
          <h4 className="font-semibold">{text.attack}</h4>
          <div className="attacks">
            <form onSubmit={submit} className="forge">
              <label>
                <span className="sr-only">{text.amount}</span>
                <span aria-hidden="true">R$</span>
                <input type="number" inputMode="decimal" min={0} max={99999} step={0.01} value={forged} onChange={(event) => setForged(event.target.value)} />
              </label>
              <button type="submit" className="quiet-button">
                {attacks[0]!.label} <Icon name="arrow" className="size-5 max-sm:hidden" />
              </button>
            </form>
            {attacks.slice(1).map((attack, index) => (
              <button key={attack.label} type="button" onClick={send(index + 1)} className="quiet-button">
                {attack.label} <Icon name="arrow" className="size-5 max-sm:hidden" />
              </button>
            ))}
          </div>
          <output aria-live="polite" data-tone={answer ? "bad" : undefined} className="verdict">
            {answer ? (
              <span key={blocked} className="verdict-in">
                <Icon name="shield" className="size-6 text-amber" />
                <span>
                  <strong>{steps[answer.stop]!.layer}:</strong>{" "}
                  {fill(answer.answer, { claimed: formatCents(outcome.claimed, locale), value: formatCents(worth, locale) })}
                </span>
              </span>
            ) : (
              <span className="text-mute">{text.note}</span>
            )}
          </output>
        </div>
      </div>
      <p className="sr-only" aria-live="polite">
        {said}
      </p>
    </div>
  );
}
