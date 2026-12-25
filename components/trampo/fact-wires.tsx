import { type CSSProperties, useRef } from "react";
import type { DemoJob } from "@/content/trampo-demo";
import { useLive } from "@/lib/ambient";
import { REVEAL } from "@/lib/motion";

/** O texto da vaga em blocos, e quais viram fatos. O trecho que tenta manipular a IA é barrado: dele não sai nada. */
export function jobBlocks(job: DemoJob) {
  return job.text.split("\n\n").map((text) => ({ text, fact: text !== job.trap }));
}

/**
 * Da vaga à nota: cada trecho lido sai da página, segue pelo fio e entra na conta. Os fios dependem de onde o texto
 * quebrou, então a medida é feita quando a cena ganha a vez, e refeita se a janela mudar de tamanho.
 */
export function FactWires({ job }: { job: DemoJob }) {
  const root = useRef<HTMLSpanElement>(null);
  const wires = useRef<SVGPathElement>(null);
  const facts = jobBlocks(job).filter((block) => block.fact).length;

  useLive(root, () => {
    const measure = () => {
      const layer = root.current;
      const figure = layer?.closest("figure");
      const score = figure?.querySelector(".trampo-ui [data-score]");
      if (!layer?.offsetWidth || !figure || !score) return;
      const { top } = layer.getBoundingClientRect();
      const middle = (node: Element) => {
        const box = node.getBoundingClientRect();
        return Math.round(box.top + box.height / 2 - top);
      };
      const goal = middle(score);
      const starts = Array.from(figure.querySelectorAll("[data-fact]"), middle);
      layer.style.setProperty("--ate", `${goal}px`);
      layer.querySelectorAll<HTMLElement>(".fact").forEach((dot, index) => dot.style.setProperty("--de", `${starts[index] ?? goal}px`));
      wires.current?.setAttribute("d", starts.map((start) => `M32 ${start}H50V${goal}H68`).join(""));
    };
    measure();
    // Trocar de vaga faz o texto entrar em cena: a medida boa é a do fim da entrada.
    const timer = setTimeout(measure, REVEAL);
    addEventListener("resize", measure);
    return () => {
      clearTimeout(timer);
      removeEventListener("resize", measure);
    };
  });

  return (
    <span ref={root} aria-hidden="true" className="ambient fact-wires" style={{ "--total": facts } as CSSProperties}>
      <svg width="100%" height="100%">
        <path ref={wires} />
      </svg>
      <span className="fact-port" />
      {Array.from({ length: facts }, (_, index) => (
        <span key={index} className="spark fact" style={{ "--vez": index } as CSSProperties} />
      ))}
    </span>
  );
}
