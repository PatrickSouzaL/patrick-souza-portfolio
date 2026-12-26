import { useLayoutEffect, useRef } from "react";
import { Fold } from "@/components/fold";
import { Sheen } from "@/components/sheen";
import type { StackData, Ui } from "@/content/dictionary";
import type { StackId } from "@/content/stack";
import { fill } from "@/lib/fill";
import { isStill, Sequence } from "@/lib/motion";
import { type Filter, has } from "./stack-stage";

type StackListProps = StackData & { text: Ui["stack"]; filter: Filter };

/** A mola de quem chega ao lugar novo: passa um pouco e volta. */
const SPRING = "linear(0, 0.35 12%, 0.82 26%, 1.045 40%, 1.06 48%, 1.01 66%, 0.995 78%, 1)";

/** Todas as tecnologias por extenso. Com filtro, quem fica desliza do lugar antigo para o novo, e quem volta aparece. */
export function StackList({ items, levels, links, text, filter }: StackListProps) {
  const list = useRef<HTMLUListElement>(null);
  const places = useRef(new Map<Element, DOMRect>());
  const namesOf = (id: StackId) => links.flatMap(([a, b]) => (a === id ? b : b === id ? a : [])).map((other) => items.find((item) => item.id === other)!.name);

  useLayoutEffect(() => {
    const before = places.current;
    const cards = [...(list.current?.children ?? [])] as HTMLElement[];
    const run = new Sequence();
    const after = new Map<Element, DOMRect>();
    for (const card of cards) {
      if (card.hidden) continue;
      const to = card.getBoundingClientRect();
      after.set(card, to);
      const from = before.get(card);
      if (before.size === 0 || isStill() || to.width === 0) continue;
      if (!from) run.add([card], [{ opacity: 0, transform: "scale(0.9)" }, { opacity: 1, transform: "none" }]);
      else if (from.x !== to.x || from.y + from.height !== to.y + to.height)
        run.add([card], [{ transform: `translate(${from.x - to.x}px, ${from.y - to.y}px)` }, { transform: "none" }], { duration: 720, easing: SPRING });
    }
    places.current = after;
    return () => run.stop();
  }, [filter]);

  return (
    <Fold bare title={text.whole} className="mt-3 max-lg:border-t max-lg:border-ink/11 lg:mt-6">
      <ul ref={list} data-quiet="" className="stack-list">
        {items.map((item) => (
          <li key={item.id} hidden={!has(item.levels, filter)}>
            {/* Quem inclina é a placa de dentro: a de fora desliza de lugar quando o filtro muda. */}
            <div data-tilt="6" className="tilt panel stack-card">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                <h3 className="lift text-title leading-snug font-semibold">{item.name}</h3>
                <p className="stack-levels">
                  {item.levels.map((level) => (
                    <span key={level} data-level={level} className="level">
                      {levels[level]}
                    </span>
                  ))}
                </p>
              </div>
              <p className="mt-1 text-base">
                <span className="sr-only">{text.use} </span>
                {item.use}
              </p>
              <p className="mt-1 text-base text-soft">
                <strong className="text-ink">{text.goal} </strong>
                {item.goal}
              </p>
              <p className="sr-only">{fill(text.links, { names: namesOf(item.id).join("; ") })}</p>
              <Sheen />
            </div>
          </li>
        ))}
      </ul>
    </Fold>
  );
}
