"use client";

import { type CSSProperties, useEffect, useRef } from "react";
import { Pager } from "@/components/pager";
import { Sheen } from "@/components/sheen";
import { FrameStill } from "@/components/system/frame-still";
import type { Ui } from "@/content/dictionary";
import { onFrame } from "@/lib/frame";
import { signal } from "@/lib/system";
import { useMedia } from "@/lib/use-media";

/** A mesma condição do CSS, em `.trail`: a seção fica presa e a rolagem anda para o lado. */
const PINNED = "(min-width: 64rem) and (min-height: 36rem) and (prefers-reduced-motion: no-preference)";
/** Onde a câmera começa e termina, em marcos: o primeiro e o último ficam perto das margens, e não no meio. */
const EDGE = 0.9;
/** Quanto a luz anda além da câmera, para acender o primeiro e o último marcos. */
const AHEAD = 1.4;
/** Altura da onda do cabo, nas unidades do fundo. O CSS usa a mesma proporção. */
const WAVE = { pinned: 11.6, swipe: 4 };

const clamp = (value: number) => Math.min(Math.max(value, 0), 1);

export interface Mark {
  id: string;
  period: string;
  year: string;
  kind: string;
  title: string;
  place: string;
  detail?: string;
  now: boolean;
}

/**
 * A trajetória pendurada em um cabo que atravessa a tela. No computador a seção fica presa e a rolagem leva a câmera de
 * um marco ao outro; no celular é o dedo que puxa a fileira. A luz corre pelo cabo e acende cada nó por onde passa.
 */
export default function Trail({ marks, label, pager }: { marks: readonly Mark[]; label: string; pager: Ui["pager"] }) {
  const root = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const year = useRef<HTMLSpanElement>(null);
  const swipe = !useMedia(PINNED, true);

  useEffect(() => {
    const box = root.current;
    const row = strip.current;
    const list = row?.firstElementChild as HTMLElement | undefined;
    if (!box || !row || !list) return;
    const cards = [...list.children] as HTMLElement[];
    const end = cards.length - 1;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let near = false;
    let before = NaN;
    let pitch = 0;
    let shownYear = "";
    let shownCard: HTMLElement | undefined;

    const paint = () => {
      if (!(pitch > 0)) return;
      let centre: number;
      let front: number;
      if (swipe) {
        centre = row.scrollLeft / pitch;
        front = centre + 0.32;
        // A fileira tem a altura do marco da vez, e não a do mais alto.
        const card = cards[Math.min(Math.round(centre), end)]!;
        if (card !== shownCard) {
          // Com altura própria, a fileira solta a dos outros marcos, que o CSS segura até aqui.
          row.style.height ||= "auto";
          row.style.height = `${(shownCard = card).offsetTop + card.offsetHeight + 4}px`;
        }
      } else {
        const { top, height } = box.getBoundingClientRect();
        const along = clamp(-top / (height - innerHeight));
        centre = EDGE + along * (end - EDGE * 2);
        front = centre - AHEAD + along * AHEAD * 2;
      }
      if (centre === before) return;
      before = centre;
      if (!swipe) list.style.transform = `translate3d(${(-centre * pitch).toFixed(2)}px, 0, 0)`;
      cards.forEach((card, index) => {
        card.dataset.lit = String(front >= index);
        const away = index - centre;
        if (!swipe && Math.abs(away) < 2.6) card.style.transform = `rotateY(${(away * -13).toFixed(2)}deg) translateZ(${(-away * away * 26).toFixed(1)}px)`;
      });
      signal("trail", { front, centre, count: cards.length, amp: swipe ? WAVE.swipe : WAVE.pinned });
      const current = marks[Math.min(Math.max(Math.round(front - 0.3), 0), end)]!.year;
      if (year.current && current !== shownYear) {
        shownYear = current;
        year.current.textContent = current;
      }
    };

    const ended = new AbortController();
    const sizes = new ResizeObserver(() => {
      pitch = cards[1]!.offsetLeft - cards[0]!.offsetLeft;
      before = NaN;
      shownCard = undefined;
      paint();
    });
    sizes.observe(list);
    const watcher = new IntersectionObserver(([entry]) => (near = entry!.isIntersecting), { rootMargin: "40% 0px" });
    // Presa, a fileira anda com a página, e ela é lida a cada quadro. Puxada com o dedo, ela mesma avisa quando correu.
    const stop = swipe ? undefined : onFrame(() => near && paint(), true);
    if (swipe) row.addEventListener("scroll", paint, { passive: true, signal: ended.signal });
    else watcher.observe(box);

    return () => {
      stop?.();
      ended.abort();
      sizes.disconnect();
      watcher.disconnect();
      // Só o que este código escreveu: a posição de cada marco também mora no estilo dele.
      list.style.removeProperty("transform");
      row.style.removeProperty("height");
      for (const card of cards) {
        card.style.removeProperty("transform");
        if (!still) delete card.dataset.lit;
      }
    };
  }, [marks, swipe]);

  return (
    <div ref={root} data-scene="about" data-lead="" data-pass="0.94 0.42" className="trail" style={{ "--n": marks.length } as CSSProperties}>
      <div data-quiet="" className="trail-head shell">
        <p aria-hidden="true">{label}</p>
        <Pager row={strip} count={marks.length} arrows={{ label, text: pager }} />
      </div>
      <div className="trail-stage">
        <p aria-hidden="true" className="trail-year">
          {/* O ano está atrás do cabo, longe da câmera: anda pouco, e para o outro lado. */}
          <span data-plane="-10" className="block">
            <span ref={year}>{marks[0]!.year}</span>
          </span>
        </p>
        <div aria-hidden="true" data-anchor="" className="trail-view">
          <FrameStill name="about" />
        </div>
        <div ref={strip} role="region" aria-label={label} tabIndex={swipe ? 0 : undefined} data-hold="" className="trail-row">
          <ol>
            {marks.map((mark, index) => (
              <li key={mark.id} data-now={mark.now} style={{ "--i": index } as CSSProperties}>
                <div data-tilt="7" data-quiet="0.96" className="tilt trail-card">
                  <p className="text-note leading-snug text-mute">
                    <span className="text-ink">{mark.period}</span> · {mark.kind}
                  </p>
                  <h3 className="mt-1 text-title leading-snug font-semibold tracking-tight text-balance">{mark.title}</h3>
                  <p className="mt-0.5 text-base leading-snug">{mark.place}</p>
                  {mark.detail && <p className="mt-1.5 text-base leading-normal text-soft">{mark.detail}</p>}
                  <Sheen />
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
