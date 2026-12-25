"use client";

import { type PointerEvent, type SyntheticEvent, useRef } from "react";
import { CopyButton } from "@/components/copy-button";
import { Icon } from "@/components/icon";
import { PULSE } from "@/components/relief/relief";
import { WhatsAppButton } from "@/components/whatsapp-button";
import { contact } from "@/content/contact";
import type { Ui } from "@/content/dictionary";
import { isStill } from "@/lib/motion";

/** Quanto do caminho até o ponteiro o botão percorre. O teto dá uns seis pixels. */
const PULL = 0.05;
/** Menor intervalo entre duas ondas, em milissegundos: descer pelos botões não vira estroboscópio. */
const WAVE_GAP = 700;

const wave = () => document.dispatchEvent(new Event(PULSE));

/**
 * As quatro formas de falar comigo. Só o botão principal é atraído pelo mouse, e só de perto. Apontar ou focar
 * qualquer um deles manda uma onda pelo relevo do fundo.
 */
export default function ContactPanel({ text, copy }: { text: Ui["contact"]; copy: Ui["copy"] }) {
  const magnet = useRef<HTMLAnchorElement>(null);
  const last = useRef<{ button: Element | null; at: number }>({ button: null, at: 0 });

  function ripple(event: SyntheticEvent) {
    const button = event.target instanceof Element ? event.target.closest("a, button") : null;
    const { button: before, at } = last.current;
    last.current.button = button;
    if (!button || button === before || performance.now() - at < WAVE_GAP) return;
    last.current.at = performance.now();
    wave();
  }

  function attract(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" || !magnet.current || isStill()) return;
    const box = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - box.left - box.width / 2) * PULL;
    const y = (event.clientY - box.top - box.height / 2) * PULL * 3;
    magnet.current.style.translate = `${x}px ${y}px`;
  }

  return (
    <div
      onPointerOver={(event) => event.pointerType === "mouse" && ripple(event)}
      onPointerLeave={() => (last.current.button = null)}
      onFocus={(event) => event.target.matches(":focus-visible") && ripple(event)}
      className="max-lg:grid max-lg:grid-cols-[1fr_auto] max-lg:gap-2.5 lg:space-y-3"
    >
      <div onPointerMove={attract} onPointerLeave={() => magnet.current?.style.removeProperty("translate")} className="lg:-m-4 lg:-mb-1 lg:p-4">
        <a ref={magnet} href={contact.linkedin} className="cta w-full justify-between gap-2 px-4 whitespace-nowrap max-sm:min-h-12 sm:px-6">
          {text.linkedin} <Icon name="external" />
        </a>
      </div>
      <a href={contact.github} className="quiet-button w-full justify-between gap-2 bg-surface px-4 max-sm:min-h-12 sm:px-6">
        GitHub <Icon name="external" />
      </a>
      <div className="col-span-full flex items-center justify-between rounded-md border border-ink/24 bg-surface pl-4 text-base sm:pl-6 lg:max-xl:pl-4 sm:text-[1.0625rem]">
        <a href={`mailto:${contact.email}`} className="text-link tap min-h-13 whitespace-nowrap max-sm:min-h-11.5 max-[23.5rem]:tracking-tight">
          {contact.email}
        </a>
        <CopyButton value={contact.email} text={copy} onCopied={wave} />
      </div>
      <div className="col-span-full">
        <WhatsAppButton payload={contact.phone.payload} text={text} />
      </div>
    </div>
  );
}
