import type { ReactNode } from "react";
import { Icon } from "@/components/icon";
import type { DemoData, Ui } from "@/content/dictionary";
import type { DemoJob } from "@/content/trampo-demo";
import { fill } from "@/lib/fill";
import { OutcomeMark } from "./outcome-mark";

interface CriteriaProps {
  demo: DemoData;
  text: Ui["demo"];
  job: DemoJob;
  pointed: string | null;
}

interface RowProps extends CriteriaProps {
  item: { name: string; rule: string; dimension: string };
  children: ReactNode;
}

function Row({ demo, text, job, pointed, item, children }: RowProps) {
  const { name, rule, dimension } = item;
  const outcome = job.breakdown.find(([line]) => line === dimension)?.[1] ?? "Não informado";
  return (
    <li data-dimension={dimension} data-peek={dimension === pointed} className="criterion row-light flex gap-3 border-t border-ink/10 text-base first:border-t-0">
      <OutcomeMark outcome={outcome} />
      <div className="min-w-0 flex-1">
        <p className="flex items-baseline justify-between gap-3 leading-snug">
          <strong>{name}</strong>
          <span className="shrink-0 text-mute">{rule}</span>
        </p>
        <span className="sr-only">{fill(text.inJob, { outcome: demo.outcomes[outcome] })}</span>
        <div className="mt-1 flex flex-wrap items-center gap-1.5">{children}</div>
      </div>
    </li>
  );
}

/** Recorte da tela "Seus critérios" do portal, na cor do site. As regras são as mesmas que geraram as notas ao lado. */
export function CriteriaPanel(props: CriteriaProps) {
  const { demo, text } = props;
  const { criteria, salary } = demo;
  return (
    <div className="panel px-4 pt-(--pad) pb-1 sm:px-5">
      <p className="text-[1.1875rem] leading-snug font-semibold">{text.criteria}</p>
      <p className="mt-0.5 text-base leading-snug text-mute">{text.criteriaNote}</p>
      <ul className="mt-1">
        {criteria.map((item) => (
          <Row key={item.name} {...props} item={item}>
            {item.options.map(([name, on]) => (
              <span key={name} data-on={on} className="option">
                {name}
                <span className="sr-only">{on ? text.accepted : text.refused}</span>
              </span>
            ))}
          </Row>
        ))}
        <Row {...props} item={salary}>
          <span className="option" data-on="true" aria-hidden="true">
            {salary.masked}
          </span>
          <span className="ml-1 flex items-center gap-1.5 text-soft">
            <Icon name="lock" className="size-4.5" /> {salary.note}
          </span>
        </Row>
      </ul>
    </div>
  );
}
