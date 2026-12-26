"use client";

import { type MouseEvent, type PointerEvent, type SyntheticEvent, useEffect, useRef, useState } from "react";
import { CopyButton } from "@/components/copy-button";
import { ExternalLink } from "@/components/external-link";
import { Icon } from "@/components/icon";
import { Sheen } from "@/components/sheen";
import { WhatsAppButton } from "@/components/whatsapp-button";
import { contact } from "@/content/contact";
import type { Ui } from "@/content/dictionary";
import { fly } from "@/lib/fly";
import { onVisit } from "@/lib/landing";
import { isStill } from "@/lib/motion";
import { notice, signal } from "@/lib/system";
import { typeOut } from "@/lib/type";

type Channel = keyof Ui["contact"]["commands"];

/** Um trecho do terminal: o texto inteiro, e um segundo nó para o que ainda falta digitar. */
const Typed = ({ kind, children }: { kind: "cmd" | "out"; children: string }) => (
  <span data-type={kind}>
    <span>{children}</span>
    <span className="invite-rest" />
  </span>
);

interface ContactDeskProps {
  lines: readonly string[];
  text: Ui["contact"];
  copy: Ui["copy"];
  hint: string;
}

/**
 * O fecho: um terminal digita o convite, e os quatro canais respondem ao lado dele. Os botões são atraídos pelo mouse
 * (`data-magnet`, em `lib/depth.ts`); apontar um deles escreve o comando no terminal, e escolher faz o pacote subir. O
 * relevo de trás só responde à mão que passa por ele, como na abertura.
 */
export default function ContactDesk({ lines, text, copy, hint }: ContactDeskProps) {
  const root = useRef<HTMLDivElement>(null);
  const terminal = useRef<HTMLDivElement>(null);
  const [command, setCommand] = useState("");
  const [sent, setSent] = useState(false);

  useEffect(() => {
    const window = terminal.current;
    if (!window || isStill() || window.getBoundingClientRect().top < innerHeight) return;
    const typing = typeOut(window);
    const watcher = new IntersectionObserver(
      ([entry]) => {
        if (!entry!.isIntersecting) return;
        watcher.disconnect();
        typing.run();
      },
      { threshold: 0.2 },
    );
    watcher.observe(window);
    const end = () => {
      watcher.disconnect();
      typing.finish();
    };
    // Quem vem pelo menu encontra o convite já escrito.
    const release = onVisit(window, end);
    return () => {
      release();
      end();
    };
  }, []);

  /** Apontar ou focar um canal: o terminal escreve o comando dele. */
  function announce(event: SyntheticEvent) {
    const button = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-channel]") : null;
    if (button) setCommand(text.commands[button.dataset.channel as Channel]);
  }

  function deploy(from: Element) {
    setSent(true);
    signal("pulse");
    notice(text.notice);
    void fly(from, { x: innerWidth / 2, y: -80 }, { count: 11, duration: 900, bend: 0.12 });
  }

  const leave = (event: MouseEvent<HTMLElement>) => deploy(event.currentTarget);

  return (
    <div
      ref={root}
      onPointerOver={(event: PointerEvent) => event.pointerType === "mouse" && announce(event)}
      onPointerDown={announce}
      onFocus={(event) => event.target.matches(":focus-visible") && announce(event)}
      className="contact-desk"
    >
      <div data-depth="0.05" className="lifted">
        <span aria-hidden="true" data-plane="6" className="shade" />
        <div data-plane="18">
          <div data-tilt="5" data-lean="3" className="tilt">
            <div ref={terminal} data-quiet="0.96" className="invite">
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
                <p className="lg:lead">
                  <Typed kind="out">{lines[0]!}</Typed>
                </p>
                <p className="invite-cmd">
                  <Typed kind="cmd">{text.invite}</Typed>
                </p>
                <p className="lg:lead">
                  <Typed kind="out">{lines[1]!}</Typed>
                </p>
                <p aria-hidden="true" className="invite-cmd invite-prompt">
                  <span>{command}</span>
                </p>
                <p aria-live="polite" className="invite-sent">
                  {sent && (
                    <>
                      <Icon name="check" className="size-4.5 text-phosphor" /> {text.sent}
                    </>
                  )}
                </p>
              </div>
            </div>
            <Sheen />
          </div>
        </div>
      </div>

      <div data-plane="8" data-quiet="" className="channels">
        <ExternalLink data-magnet="" data-channel="linkedin" href={contact.linkedin} hint={hint} onClick={leave} className="cta w-full justify-between gap-2 px-4 whitespace-nowrap sm:px-5">
          {text.linkedin} <Icon name="external" />
        </ExternalLink>
        <ExternalLink data-magnet="" data-channel="github" href={contact.github} hint={hint} onClick={leave} className="quiet-button w-full justify-between gap-2 bg-surface px-4 sm:px-5">
          GitHub <Icon name="external" />
        </ExternalLink>
        <div data-magnet="" data-channel="email" className="channel-email col-span-full">
          <a href={`mailto:${contact.email}`} onClick={leave} className="text-link tap whitespace-nowrap">
            {contact.email}
          </a>
          <CopyButton value={contact.email} text={copy} onCopied={() => root.current && deploy(root.current.querySelector('[data-channel="email"]')!)} />
        </div>
        <div
          data-magnet=""
          data-channel="whatsapp"
          onClick={(event) => event.target instanceof Element && event.target.closest("a") && leave(event)}
          className="col-span-full"
        >
          <WhatsAppButton payload={contact.phone.payload} text={text} hint={hint} />
        </div>
      </div>
    </div>
  );
}
