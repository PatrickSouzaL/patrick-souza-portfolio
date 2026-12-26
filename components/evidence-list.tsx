import type { Dictionary } from "@/content/dictionary";
import type { Evidence } from "@/content/schema";
import { fill } from "@/lib/fill";
import { formatDate } from "@/lib/format";
import { ExternalLink } from "./external-link";

type Layout = "lista" | "coluna" | "grade";

const lists: Record<Layout, string> = {
  lista: "",
  coluna: "grid grid-cols-2 gap-x-6 lg:grid-cols-1",
  grade: "grid grid-cols-2 gap-x-6",
};

/** Cada número é um link para a fonte que o comprova. Em lista, ao lado do texto; em coluna ou grade, acima dele. */
export function EvidenceList({ t, items, layout = "lista" }: { t: Dictionary; items: readonly Evidence[]; layout?: Layout }) {
  const [first] = items;
  const stacked = layout !== "lista";
  return (
    <div>
      <ul className={lists[layout]}>
        {items.map((item) => (
          <li key={item.label} className="border-t border-ink/12">
            <ExternalLink href={item.source} hint={t.ui.newTab} className={stacked ? "block h-full py-3 lg:py-4" : "row-light flex min-h-13 items-center gap-4 py-2.5"}>
              <span
                className={`font-mono leading-none font-bold tracking-tight tabular-nums ${stacked ? "block text-[1.3125rem] lg:text-[1.5rem]" : "w-[5.25rem] shrink-0 text-[1.1875rem]"}`}
              >
                {item.value}
              </span>
              <span className={`text-link text-control leading-snug text-soft ${stacked ? "mt-1.5 inline-block lg:mt-2" : ""}`}>{item.label}</span>
            </ExternalLink>
          </li>
        ))}
      </ul>
      {first && (
        <p className="border-t border-ink/12 pt-2.5 text-note text-mute lg:pt-3.5">
          {fill(t.ui.evidence, { date: formatDate(first.verifiedAt, t.locale) })}
        </p>
      )}
    </div>
  );
}
