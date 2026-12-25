import { Icon, type IconName } from "@/components/icon";
import type { Outcome } from "@/content/trampo-demo";

const marks: Record<Outcome, { icon: IconName; tone: string }> = {
  Atende: { icon: "check", tone: "atende" },
  "Atende em parte": { icon: "dash", tone: "parte" },
  "Não atende": { icon: "cross", tone: "falha" },
  "Não informado": { icon: "dash", tone: "vazio" },
  Ignorado: { icon: "dash", tone: "vazio" },
};

/** O sinal acompanha a palavra, nunca a substitui. */
export function OutcomeMark({ outcome }: { outcome: Outcome }) {
  const { icon, tone } = marks[outcome];
  return (
    <span aria-hidden="true" data-mark="" data-tone={tone} className="outcome">
      <Icon name={icon} className="size-4" />
    </span>
  );
}
