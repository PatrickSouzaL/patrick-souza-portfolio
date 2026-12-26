"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import type { Ui } from "@/content/dictionary";
import { useChoice } from "@/lib/choice";
import { neutralPath } from "@/lib/locale";
import { isStill } from "@/lib/motion";
import { onRoute, reading, type Stop } from "@/lib/route";
import { onNotice } from "@/lib/system";
import { FINE, STILL, useMedia } from "@/lib/use-media";
import { PacketCursor } from "./packet-cursor";
import { PointerRing } from "./pointer-ring";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** Belo Horizonte fica em UTC−3 o ano todo: o horário de verão acabou em 2019. */
const OFFSET = -3 * HOUR;
/** Onde fica guardado que a pessoa desligou o que segue o cursor, só no navegador dela. */
const TRAIL_KEY = "rastro";
/** Quanto tempo um aviso fica na barra. */
const NOTICE = 5200;
/** A largura em que a barra diz só o essencial. */
const NARROW = "(width < 48rem)";

/** O trecho `HH:MM:SS` de um instante em UTC. Com movimento reduzido, e onde não cabe, só horas e minutos. */
const clock = (time: number, short: boolean) => new Date(time).toISOString().slice(11, short ? 16 : 19);

type State = keyof Ui["system"]["states"];

interface StatusBarProps {
  text: Ui["system"];
  /** Quando esta versão foi gerada, em milissegundos. */
  since: number;
}

/**
 * A barra de estado do sistema, presa embaixo em todas as páginas: a seção da vez como um serviço, a situação, a hora
 * em Belo Horizonte e há quanto tempo esta versão está no ar. Só mostra o que é verdade. No HTML, que é fixo, não há
 * hora certa para dizer: o lugar fica reservado, sem número inventado.
 */
export function StatusBar({ text, since }: StatusBarProps) {
  const path = neutralPath(usePathname());
  const unit = useRef<HTMLSpanElement>(null);
  const state = useRef<HTMLSpanElement>(null);
  const message = useRef<HTMLSpanElement>(null);
  const now = useRef<HTMLSpanElement>(null);
  const age = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLElement>(null);
  const fine = useMedia(FINE);
  const still = useMedia(STILL, true);
  const [trail, toggleTrail] = useChoice(TRAIL_KEY);
  // Em inglês o lugar vem com o país, que no celular tomaria o espaço do nome do serviço.
  const [city, country] = text.place.split(", ");

  // Qual serviço: a seção na linha de leitura. Fora da home, o fim do endereço: o case de um projeto é o mesmo serviço.
  useEffect(() => {
    let route: readonly Stop[] = [];
    let shown = "";
    const paint = () => {
      const id = route[Math.floor(reading(route))]?.id ?? path.split("/").at(-1)!;
      const name = (text.services as Record<string, string>)[id] ?? id;
      if (name !== shown && unit.current) unit.current.textContent = shown = name;
    };
    const release = onRoute((stops) => {
      route = stops;
      paint();
    });
    addEventListener("scroll", paint, { passive: true });
    paint();
    return () => {
      release();
      removeEventListener("scroll", paint);
    };
  }, [path, text]);

  // Situação: o que o fundo vivo diz de si mesmo e se há rede.
  useEffect(() => {
    const root = document.documentElement;
    const read = (): State => (!navigator.onLine ? "offline" : root.dataset.field === "still" ? "calm" : root.dataset.field === "live" ? "running" : "starting");
    const paint = () => {
      const value = read();
      const words = text.states[value];
      // No celular fica só o que muda: "operacional, modo calmo" tomaria o lugar do nome do serviço.
      if (state.current) state.current.textContent = matchMedia(NARROW).matches ? words.split(", ").at(-1)! : words;
      if (bar.current) bar.current.dataset.state = value;
    };
    const observer = new MutationObserver(paint);
    observer.observe(root, { attributeFilter: ["data-field"] });
    addEventListener("online", paint);
    addEventListener("offline", paint);
    paint();
    return () => {
      observer.disconnect();
      removeEventListener("online", paint);
      removeEventListener("offline", paint);
    };
  }, [text]);

  useEffect(() => {
    const tick = () => {
      if (document.hidden) return;
      const time = Date.now();
      const calm = isStill() || matchMedia(NARROW).matches;
      const elapsed = Math.max(time - since, 0);
      if (now.current) now.current.textContent = clock(time + OFFSET, calm);
      if (age.current) age.current.textContent = `${Math.floor(elapsed / DAY)} d ${clock(elapsed % DAY, calm)}`;
      if (bar.current) bar.current.dataset.ready = "true";
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [since]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const release = onNotice((words) => {
      const line = message.current;
      if (!line) return;
      clearTimeout(timer);
      line.textContent = words;
      line.dataset.on = "true";
      timer = setTimeout(() => line.removeAttribute("data-on"), NOTICE);
    });
    return () => {
      clearTimeout(timer);
      release();
    };
  }, []);

  return (
    <aside ref={bar} aria-label={text.label} className="status-bar">
      <div className="shell flex h-full items-center gap-x-5 max-md:gap-x-3 max-md:px-4">
        <p className="flex min-w-0 items-center gap-2.5">
          <span aria-hidden="true" className="status-dot" />
          <span className="truncate text-ink">
            <span ref={unit} />
            <span className="max-md:hidden">.service</span>
          </span>
          <span ref={state} className="shrink-0">
            {text.states.starting}
          </span>
        </p>
        {/* O mesmo resultado já é dito ao lado de quem o provocou: aqui ele só se repete para quem vê. */}
        <span ref={message} aria-hidden="true" className="status-message" />
        <p className="status-clock ml-auto">
          <span className="max-lg:hidden">
            {text.age} <span ref={age} className="status-age" />
          </span>
          <span>
            {city}
            {country && <span className="max-md:hidden">, {country}</span>} <span ref={now} className="status-now" />
          </span>
        </p>
        {fine && !still && (
          <button type="button" aria-pressed={trail} onClick={toggleTrail} className="status-switch">
            {text.trail}
            <span aria-hidden="true" className="status-toggle" />
          </button>
        )}
      </div>
      {fine && !still && trail && (
        <>
          <PacketCursor />
          <PointerRing />
        </>
      )}
    </aside>
  );
}
