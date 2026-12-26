import type { Dictionary } from "@/content/dictionary";
import type { SectionId } from "@/content/sections";

/**
 * O refrão de toda seção: número, assunto e a linha que cresce quando ela chega à tela.
 * O número é maior que o rótulo porque o zero desta fonte tem um traço dentro, e em corpo pequeno ele se lê como 8. E só o
 * rótulo se decifra: número embaralhado, mesmo por um instante, é número errado.
 */
export function Eyebrow({ t, id }: { t: Dictionary; id: SectionId }) {
  const { number, label } = t.marks[id];
  return (
    <p data-reveal="" data-quiet="0.92" className="eyebrow">
      <span>
        <span className="text-base leading-none font-semibold text-ink">{number}</span>
        {" — "}
        <span data-decode="">{label}</span>
      </span>
    </p>
  );
}
