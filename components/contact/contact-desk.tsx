"use client";

import { type MouseEvent, type PointerEvent, type SyntheticEvent, useEffect, useRef, useState } from "react";
import { CopyButton } from "@/components/copy-button";
import { Icon } from "@/components/icon";
import { Sheen } from "@/components/sheen";
import { WhatsAppButton } from "@/components/whatsapp-button";
import { contact } from "@/content/contact";
import type { Ui } from "@/content/dictionary";
import { decode } from "@/lib/decode";
import { fly } from "@/lib/fly";
import { isStill } from "@/lib/motion";
import { notice, signal } from "@/lib/system";
import { typeOut } from "@/lib/type";

type Channel = keyof Ui["contact"]["commands"];

/** Menor intervalo entre duas ondas, em milissegundos: descer pelos botões não vira estroboscópio. */
const WAVE_GAP = 700;
/** O pacote sobe antes de a página ir embora. */
const FAREWELL = 1050;

const wave = () => signal("pulse");

/** Um trecho do terminal: o texto inteiro, e um segundo nó para o que ainda falta digitar. */
const Typed = ({ kind, children }: { kind: "cmd" | "out"; children: string }) => (
  <span data-type={kind}>
    <span>{children}</span>
    <span aria-hidden="true" className="invisible" />
  </span>
);

/**
 * O fecho: um terminal digita o convite, e os quatro canais respondem ao lado dele. Os botões são atraídos pelo mouse
 * (`data-magnet`, em `lib/depth.ts`); apontar um deles escreve o comando no terminal e manda uma onda verde pelo relevo;
 * escolher faz o pacote subir.
 */
export default function ContactDesk({ lines, text, copy }: { lines: readonly string[]; text: Ui["contact"]; copy: Ui["copy"] }) {
  const root = useRef<HTMLDivElement>(null);
  const terminal = useRef<HTMLDivElement>(null);
  const prompt = useRef<HTMLSpanElement>(null);
  const last = useRef<{ button: Element | null; at: number }>({ button: null, at: 0 });
  const [command, setCommand] = useState("");
  const [sent, setSent] = useState(false);

  useEffect(() => {
    const window = terminal.current;
    if (!window || isStill() || window.getBoundingClientRect().top < innerHeight) return;
    const typing = typeOut(window, wave);
    const watcher = new IntersectionObserver(
      ([entry]) => {
        if (!entry!.isIntersecting) return;
        watcher.disconnect();
        typing.run();
      },
      { threshold: 0.35 },
    );
    watcher.observe(window);
    return () => {
      watcher.disconnect();
      typing.finish();
    };
  }, []);

  useEffect(() => {
    if (command && prompt.current) decode(prompt.current, 300);
  }, [command]);

  /** Apontar ou focar um canal: o terminal escreve o comando dele, e o relevo responde. */
  function announce(event: SyntheticEvent) {
    const button = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-channel]") : null;
    const { button: before, at } = last.current;
    last.current.button = button;
    if (!button || button === before) return;
    setCommand(text.commands[button.dataset.channel as Channel]);
    if (performance.now() - at < WAVE_GAP) return;
    last.current.at = performance.now();
    wave();
  }

  function deploy(from: Element) {
    setSent(true);
    signal("launch");
    notice(text.notice);
    void fly(from, { x: innerWidth / 2, y: -80 }, { count: 11, duration: 900, bend: 0.12 });
  }

  /** Link de fora espera o pacote subir. Com tecla de abrir em outra aba, ou sem movimento, vai na hora. */
  function leave(event: MouseEvent<HTMLAnchorElement>) {
    deploy(event.currentTarget);
    const { href } = event.currentTarget;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0 || isStill()) return;
    event.preventDefault();
    setTimeout(() => location.assign(href), FAREWELL);
  }

  return (
    <div
      ref={root}
      onPointerOver={(event: PointerEvent) => event.pointerType === "mouse" && announce(event)}
      onPointerDown={announce}
      onPointerLeave={() => (last.current.button = null)}
      onFocus={(event) => event.target.matches(":focus-visible") && announce(event)}
      className="contact-desk"
    >
      <div data-depth="0.05" className="lifted">
        <span aria-hidden="true" data-plane="6" className="shade" />
        <div data-plane="18">
          <div data-tilt="5" data-lean="3" className="tilt">
            <div ref={terminal} className="invite">
              <p aria-hidden="true" className="invite-bar">
                <span />
                <span />
                <span />
                {text.window}
              </p>
              <div className="invite-body">
                <p className="invite-cmd">
                  <Typed kind="cmd">{text.who}</Typed>
                </p>
                <p className="lead max-lg:text-[1.0625rem]">
                  <Typed kind="out">{lines[0]!}</Typed>
                </p>
                <p className="invite-cmd">
                  <Typed kind="cmd">{text.invite}</Typed>
                </p>
                <p className="lead max-lg:text-[1.0625rem]">
                  <Typed kind="out">{lines[1]!}</Typed>
                </p>
                <p aria-hidden="true" className="invite-cmd invite-prompt">
                  <span ref={prompt} key={command}>
                    {command}
                  </span>
                </p>
                <p aria-live="polite" className="invite-sent">
                  {sent && (
                    <>
                      <Icon name="check" className="size-5 text-phosphor" /> {text.sent}
                    </>
                  )}
                </p>
              </div>
            </div>
            <Sheen />
          </div>
        </div>
      </div>

      <div data-plane="8" className="channels">
        <a data-magnet="" data-channel="linkedin" href={contact.linkedin} onClick={leave} className="cta min-h-14 w-full justify-between gap-2 px-4 whitespace-nowrap max-sm:min-h-12 sm:px-6">
          {text.linkedin} <Icon name="external" />
        </a>
        <a data-magnet="" data-channel="github" href={contact.github} onClick={leave} className="quiet-button min-h-14 w-full justify-between gap-2 bg-surface px-4 max-sm:min-h-12 sm:px-6">
          GitHub <Icon name="external" />
        </a>
        <div
          data-magnet=""
          data-channel="email"
          className="col-span-full flex items-center justify-between rounded-md border border-ink/24 bg-surface pl-4 text-base sm:pl-6 sm:text-[1.0625rem] lg:max-xl:pl-4"
        >
          <a href={`mailto:${contact.email}`} onClick={(event) => deploy(event.currentTarget)} className="text-link tap min-h-13 whitespace-nowrap max-sm:min-h-11.5 max-[23.5rem]:tracking-tight">
            {contact.email}
          </a>
          <CopyButton value={contact.email} text={copy} onCopied={() => root.current && deploy(root.current.querySelector('[data-channel="email"]')!)} />
        </div>
        <div data-magnet="" data-channel="whatsapp" onClick={(event) => deploy(event.currentTarget)} className="col-span-full">
          <WhatsAppButton payload={contact.phone.payload} text={text} />
        </div>
      </div>
    </div>
  );
}
