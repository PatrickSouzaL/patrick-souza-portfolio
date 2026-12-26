"use client";

import { type AnimationEvent, createContext, type FocusEvent, type MouseEvent, type PointerEvent, type ReactNode, use, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icon";
import type { Ui } from "@/content/dictionary";
import { Aim } from "@/lib/aim";
import { signal } from "@/lib/system";
import { wave } from "@/lib/wave";

const PANEL = "projetos-previa";
/** Onde um clique ou o ponteiro ainda é assunto da prévia. Fora daqui, o clique solta o que estava fixado. */
const KEEP = ".rail > li, .preview";

/** A linha da lista em que o evento aconteceu, a partir de zero. A prévia também tem listas: as dela não contam. */
function rowOf(target: EventTarget) {
  const row = target instanceof Element ? target.closest(".rail > li") : null;
  return row?.parentElement ? [...row.parentElement.children].indexOf(row) : -1;
}

const within = (target: EventTarget | null, selector: string) => target instanceof Element && target.closest(selector) !== null;

interface Shelf {
  turn: number;
  pinned: boolean;
  toggle: (row: number) => void;
  release: () => void;
}

const ShelfContext = createContext<Shelf>({ turn: 0, pinned: false, toggle: () => {}, release: () => {} });

/**
 * Reveza a prova ao lado da lista. Quem conta o tempo é a própria barra de progresso: ela é uma animação do CSS que só
 * corre com a seção em cena, e quando termina passa a vez. Apontar ou focar uma linha para o revezamento nela, e a prova
 * espera enquanto o mouse estiver na lista ou no painel. Clicar fixa: só outro clique, fora daqui, ou o Esc solta.
 */
export function Rotation({ rows, className, children }: { rows: number; className: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const shown = useRef(0);
  const [turn, setTurn] = useState(0);
  const [over, setOver] = useState(false);
  const [focused, setFocused] = useState(false);
  const [pinned, setPinned] = useState(false);
  const aim = useRef<Aim>(null);
  const reading = () => (aim.current ??= new Aim(() => root.current?.querySelector(".preview")));

  // No fundo vivo, a placa do projeto da vez sobe e acende. Ao lado, a troca de prova sai como uma onda da linha dele.
  useEffect(() => {
    signal("focus", turn);
    if (shown.current !== turn) wave(root.current?.querySelector<HTMLElement>(".stage"), { x: 0, y: (turn + 0.5) / rows, force: 46, duration: 760 });
    shown.current = turn;
  }, [turn, rows]);

  useEffect(() => () => aim.current?.cancel(), []);

  useEffect(() => {
    if (!pinned) return;
    const ended = new AbortController();
    const outside = ({ target, button, clientX }: globalThis.PointerEvent) => {
      // A barra de rolagem não é um lugar da página.
      if (button === 0 && clientX < document.documentElement.clientWidth && !within(target, KEEP)) setPinned(false);
    };
    const escape = ({ key, target }: globalThis.KeyboardEvent) => key === "Escape" && !within(target, "dialog") && setPinned(false);
    document.addEventListener("pointerdown", outside, { signal: ended.signal });
    document.addEventListener("keydown", escape, { signal: ended.signal });
    return () => ended.abort();
  }, [pinned]);

  const shelf: Shelf = {
    turn,
    pinned,
    toggle(row) {
      reading().cancel();
      setPinned(!pinned || row !== turn);
      setTurn(row);
    },
    release: () => setPinned(false),
  };

  function point(event: PointerEvent) {
    if (event.pointerType !== "mouse") return;
    const row = rowOf(event.target);
    reading().move(event);
    if (row >= 0 || within(event.target, KEEP)) setOver(true);
    if (row < 0 || row === turn || pinned) reading().cancel();
    else reading().choose(() => setTurn(row));
  }

  function leave(event: PointerEvent) {
    if (event.pointerType !== "mouse") return;
    reading().cancel();
    setOver(false);
  }

  function focus({ target }: FocusEvent) {
    const row = rowOf(target);
    if (row < 0 || !target.matches(":focus-visible")) return;
    setFocused(true);
    if (!pinned) setTurn(row);
  }

  // Um clique no painel, ou o fim de um trecho selecionado nele, também fixa: o que se está lendo não pode ir embora.
  const settle = (event: MouseEvent) => within(event.target, ".stage") && setPinned(true);
  const pass = (event: AnimationEvent) => event.animationName === "revezar" && setTurn((turn + 1) % rows);

  return (
    <ShelfContext value={shelf}>
      <div
        ref={root}
        data-ambient="servidor"
        data-turn={turn}
        data-held={over || focused || pinned}
        data-pinned={pinned}
        onAnimationEnd={pass}
        onPointerMove={(event) => event.pointerType === "mouse" && reading().move(event)}
        onPointerOver={point}
        onPointerLeave={leave}
        onFocus={focus}
        onBlur={() => setFocused(false)}
        onClick={settle}
        className={className}
      >
        {children}
      </div>
    </ShelfContext>
  );
}

/** A linha inteira, no computador: um clique, ou Enter, fixa a prévia do projeto. No celular ela é o próprio link. */
export function PinRow({ row, label }: { row: number; label: string }) {
  const { turn, pinned, toggle } = use(ShelfContext);
  return <button type="button" aria-label={label} aria-expanded={pinned && turn === row} aria-controls={PANEL} onClick={() => toggle(row)} className="row-pin" />;
}

interface PreviewProps {
  /** O texto da legenda, no idioma da página. */
  text: Ui["projects"];
  /** A âncora da seção de cada projeto, na ordem da lista. */
  slugs: readonly string[];
  children: ReactNode;
}

/**
 * A prévia e a legenda dela. Fixada, a placa descansa de frente e o texto se seleciona como em qualquer lugar; para quem
 * ouve a página, é só então que ela existe, porque solta ela repete o que cada seção já diz.
 */
export function Preview({ text, slugs, children }: PreviewProps) {
  const { turn, pinned, release } = use(ShelfContext);
  return (
    <div id={PANEL} role="region" aria-label={text.preview} aria-hidden={!pinned} data-rests={pinned} className="preview">
      <div data-depth="0.09" className="relative">
        {children}
        <div data-quiet="" className="preview-note">
          {pinned ? (
            <>
              <span className="mr-auto flex items-center gap-1.5 font-semibold text-accent">
                <Icon name="pin" className="size-4" /> {text.pinned}
              </span>
              <a href={`#${slugs[turn]}`} className="text-link tap">
                {text.go}
              </a>
              <button type="button" onClick={release} className="text-link tap cursor-pointer gap-2">
                {text.release} <kbd className="font-mono text-mute">Esc</kbd>
              </button>
            </>
          ) : (
            text.hint
          )}
        </div>
      </div>
    </div>
  );
}
