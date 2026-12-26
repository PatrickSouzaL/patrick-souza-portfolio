import type { ReactNode } from "react";
import { Fold } from "@/components/fold";
import { Icon } from "@/components/icon";
import type { DemoData, Ui } from "@/content/dictionary";
import { fill } from "@/lib/fill";
import { type CriterionId, type Dimension, FATAL, type Result, ruler, type Setting, type Settings } from "@/lib/scoring";
import { OutcomeMark } from "./outcome-mark";

interface CriteriaProps {
  demo: DemoData;
  text: Ui["demo"];
  settings: Settings;
  result: Result;
  pointed: Dimension | null;
  onChange: (id: CriterionId, setting: Setting) => void;
}

interface RowProps extends CriteriaProps {
  id: CriterionId;
  name: string;
  dimension: Dimension;
  children: ReactNode;
}

function Row({ demo, text, settings, result, pointed, onChange, id, name, dimension, children }: RowProps) {
  const setting = settings[id];
  const outcome = result.lines.find((line) => line.dimension === dimension)!.outcome;
  const rule = demo.weights[setting.level]!;
  return (
    <li data-dimension={dimension} data-criterion={id} data-peek={dimension === pointed} className="criterion row-light flex gap-3 border-t border-ink/10 text-control first:border-t-0">
      <OutcomeMark outcome={outcome} />
      <div className="min-w-0 flex-1">
        <p className="flex items-baseline justify-between gap-3 leading-snug">
          <strong>{name}</strong>
          <span data-level={setting.level === FATAL ? "fatal" : undefined} className="rule">
            {rule}
          </span>
        </p>
        <span className="sr-only">{fill(text.inJob, { outcome: demo.outcomes[outcome] })}</span>
        <div className="criterion-controls">
          {children}
          {ruler[id] > 0 && (
            <input
              type="range"
              min={0}
              max={ruler[id]}
              value={setting.level}
              aria-label={fill(text.weight, { name })}
              aria-valuetext={rule}
              onChange={(event) => onChange(id, { ...setting, level: Number(event.target.value) })}
              className="ruler"
            />
          )}
        </div>
      </div>
    </li>
  );
}

/** Quantos critérios ficam à vista no celular. Os outros esperam no acordeão, e continuam valendo. */
const FIRST = 2;

/** Recorte da tela "Seus critérios" do portal, na cor do site. Mexer em qualquer um refaz a nota da vaga na hora. */
export function CriteriaPanel(props: CriteriaProps) {
  const { demo, text, settings, onChange } = props;
  const { criteria, salary } = demo;
  const rows = criteria.map((item) => {
    const setting = settings[item.id];
    return (
            <Row key={item.id} {...props} {...item}>
              {item.options.map((name, index) =>
                // Um critério com uma opção só não tem o que escolher: o que muda nele é o peso.
                item.options.length === 1 ? (
                  <span key={name} data-on="true" className="option">
                    {name}
                  </span>
                ) : (
                  <label key={name} className="option">
                    <input
                      type="checkbox"
                      checked={setting.accepts[index]}
                      onChange={() => onChange(item.id, { ...setting, accepts: setting.accepts.map((on, place) => (place === index ? !on : on)) })}
                    />
                    {name}
                  </label>
                ),
              )}
            </Row>
    );
  });
  return (
    <div className="panel px-4 pt-(--pad) pb-1 sm:px-5">
      <p className="text-[1.125rem] leading-snug font-semibold">{text.criteria}</p>
      <p className="mt-0.5 text-note leading-snug text-mute">{text.criteriaNote}</p>
      <ul className="mt-1">{rows.slice(0, FIRST)}</ul>
      <Fold bare as="h4" title={text.more} className="border-t border-ink/10">
        <ul>
          {rows.slice(FIRST)}
          <Row {...props} id="salary" name={salary.name} dimension="salario">
            <span className="option" data-on="true" aria-hidden="true">
              {salary.masked}
            </span>
            <span className="ml-1 flex items-center gap-1.5 text-note text-soft">
              <Icon name="lock" className="size-4.5" /> {salary.note}
            </span>
          </Row>
        </ul>
      </Fold>
    </div>
  );
}
