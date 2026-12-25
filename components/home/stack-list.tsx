"use client";

import { type CSSProperties, useId, useLayoutEffect, useRef, useState } from "react";
import type { StackData, Ui } from "@/content/dictionary";
import type { StackLevel } from "@/content/schema";
import type { StackId } from "@/content/stack";
import { fill } from "@/lib/fill";
import { isStill, Sequence } from "@/lib/motion";
import { gridWires, listWires, type Wiring } from "@/lib/wires";

type Filter = StackLevel | "tudo";

/** No celular o fio corre na margem da página, na altura do nome de cada linha, sem encostar no texto. */
const MARGIN = { trunk: -13, edge: -6, middle: 22 };

const has = (levels: readonly StackLevel[], filter: Filter) => filter === "tudo" || levels.includes(filter);
const filters: readonly Filter[] = ["tudo", "producao", "aprofundando"];

/** Larguras em doze colunas, por quantidade de cartões: toda linha fecha, e nenhuma repete a divisão da anterior. */
const spans: Record<number, readonly number[]> = {
  10: [5, 4, 3, 4, 3, 5, 3, 3, 3, 3],
  7: [5, 4, 3, 3, 3, 3, 3],
  5: [7, 5, 4, 4, 4],
};

/**
 * Cada tecnologia é um `<details>`: no celular, uma linha que abre; no computador, um cartão que já mostra o uso e
 * troca para o objetivo no hover, no foco ou no clique. Sem script, a lista inteira está na página; o filtro só recorta.
 * Apontar um cartão, ou abrir uma linha no celular, puxa fios até as tecnologias que trabalham junto com ela.
 * O filtro e a lista são itens da grade da seção (`stack-layout`), para o filtro dividir a faixa com o título.
 */
export default function StackList({ stack: { items, levels, links }, text }: { stack: StackData; text: Ui["stack"] }) {
  const group = useId();
  const list = useRef<HTMLUListElement>(null);
  const places = useRef(new Map<Element, DOMRect>());
  const sequence = useRef(new Sequence());
  const [filter, setFilter] = useState<Filter>("tudo");
  const [graph, setGraph] = useState<Wiring & { of: StackId | null; on: boolean }>({ wires: [], ports: [], of: null, on: false });
  const visible = items.filter((item) => has(item.levels, filter));
  /** Com quem uma tecnologia trabalha, nos dois sentidos da ligação. */
  const linksOf = (id: StackId) => links.flatMap(([a, b]) => (a === id ? b : b === id ? a : []));
  const namesOf = (id: StackId) => linksOf(id).map((other) => items.find((item) => item.id === other)!.name);
  const linked: readonly StackId[] = graph.on && graph.of ? linksOf(graph.of) : [];

  /** As medidas são de layout, sem transformação: valem também com um cartão a caminho do lugar novo. */
  function relate(id: StackId) {
    const cards = [...(list.current?.children ?? [])] as HTMLElement[];
    const boxes = cards.map((card) => ({ x: card.offsetLeft, y: card.offsetTop, w: card.offsetWidth, h: card.offsetHeight }));
    const place = (of: StackId) => visible.findIndex((item) => item.id === of);
    const targets = linksOf(id).map(place).filter((index) => index >= 0);
    const columns = new Set(boxes.map((box) => box.x)).size > 1;
    setGraph({ ...(columns ? gridWires(boxes, place(id), targets) : listWires(boxes, place(id), targets, MARGIN)), of: id, on: true });
  }

  /** Só quem puxou os fios os recolhe: ao passar de um cartão a outro, a saída do primeiro chega depois. */
  function release(id: StackId) {
    setGraph((last) => (last.of === id ? { ...last, on: false } : last));
  }

  function choose(next: Filter) {
    sequence.current.stop();
    setGraph((last) => ({ ...last, on: false }));
    places.current = new Map([...(list.current?.children ?? [])].map((card) => [card, card.getBoundingClientRect()]));
    setFilter(next);
  }

  // Quem fica desliza do lugar antigo para o novo; quem volta aparece. Só `transform` e `opacity`.
  useLayoutEffect(() => {
    const before = places.current;
    if (before.size === 0 || isStill()) return;
    const run = (sequence.current = new Sequence());
    for (const card of list.current?.querySelectorAll<HTMLElement>(":scope > li") ?? []) {
      const from = before.get(card);
      const to = card.getBoundingClientRect();
      if (!from) run.add([card], [{ opacity: 0, transform: "scale(0.96)" }, { opacity: 1, transform: "none" }]);
      else if (from.x !== to.x || from.y !== to.y)
        run.add([card], [{ transform: `translate(${from.x - to.x}px, ${from.y - to.y}px)` }, { transform: "none" }]);
    }
    places.current = new Map();
  }, [filter]);

  return (
    <div className="contents">
      <fieldset className="stack-filter">
        <legend className="sr-only">{text.filter}</legend>
        {filters.map((id) => (
          <label key={id} className="choice flex-auto justify-center gap-2 px-2 whitespace-nowrap lg:flex-none lg:gap-3 lg:px-4">
            <input type="radio" name={group} value={id} checked={filter === id} onChange={() => choose(id)} />
            {id === "tudo" ? text.all : levels[id]}
            <span className="font-mono text-code max-sm:hidden">{items.filter((item) => has(item.levels, id)).length}</span>
          </label>
        ))}
      </fieldset>
      <p className="sr-only" aria-live="polite">
        {filter === "tudo" ? "" : fill(text.count, { count: visible.length, level: levels[filter] })}
      </p>

      <div className="stack-body">
        <ul ref={list} className="stack-cards">
          {visible.map((item, index) => (
            <li
              key={item.id}
              data-linked={linked.includes(item.id)}
              onPointerEnter={(event) => event.pointerType === "mouse" && relate(item.id)}
              onPointerLeave={(event) => event.pointerType === "mouse" && release(item.id)}
              onFocus={(event) => event.target.matches(":focus-visible") && relate(item.id)}
              onBlur={() => release(item.id)}
              className="stack-item"
              style={{ "--span": spans[visible.length]?.[index] ?? 4, "--ordem": index } as CSSProperties}
            >
              <details className="stack-card" onToggle={(event) => (event.currentTarget.open ? relate : release)(item.id)}>
                <summary>
                  <h3 className="text-[1.125rem] leading-snug font-semibold tracking-tight lg:text-[1.25rem] lg:leading-tight">{item.name}</h3>
                  <span aria-hidden="true" className="fold-mark row-span-2" />
                  <span className="stack-levels">
                    {item.levels.map((level) => (
                      <span key={level} data-level={level} className="level">
                        {levels[level]}
                      </span>
                    ))}
                  </span>
                </summary>
                <div className="stack-text">
                  <p className="stack-use">
                    <span className="sr-only">{text.use} </span>
                    {item.use}
                  </p>
                  <p className="stack-goal">
                    <strong>{text.goal} </strong>
                    <span className="text-soft">{item.goal}</span>
                  </p>
                  <p className="sr-only">{fill(text.links, { names: namesOf(item.id).join("; ") })}</p>
                </div>
              </details>
            </li>
          ))}
        </ul>
        <div key={graph.of} aria-hidden="true" data-on={graph.on} className="wires">
          {graph.wires.map((wire, index) => (
            <span
              key={index}
              data-vertical={wire.vertical}
              data-back={wire.back}
              className="wire"
              style={{ left: wire.x, top: wire.y, "--comprimento": `${wire.length}px`, "--passo": wire.step } as CSSProperties}
            />
          ))}
          {graph.ports.map((port, index) => (
            <span key={index} className="wire-port" style={{ left: port.x, top: port.y, "--passo": port.step } as CSSProperties} />
          ))}
        </div>
      </div>
    </div>
  );
}
