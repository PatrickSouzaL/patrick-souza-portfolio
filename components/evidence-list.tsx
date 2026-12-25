import type { Dictionary } from "@/content/dictionary";
import type { Evidence } from "@/content/schema";
import { fill } from "@/lib/fill";
import { formatDate } from "@/lib/format";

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
            <a href={item.source} className={stacked ? "block h-full py-3 lg:py-4" : "row-light flex min-h-13 items-center gap-4 py-2.5"}>
              <span
                className={`font-mono leading-none font-bold tracking-tight tabular-nums ${stacked ? "block text-[1.75rem] lg:text-[2.25rem]" : "w-[6.5rem] shrink-0 text-[1.5rem]"}`}
              >
                {item.value}
              </span>
              <span className={`text-link leading-snug text-soft ${stacked ? "mt-1.5 inline-block lg:mt-2.5" : ""}`}>{item.label}</span>
            </a>
          </li>
        ))}
      </ul>
      {first && (
        <p className="border-t border-ink/12 pt-2.5 text-base leading-normal text-mute lg:pt-3.5">
          {fill(t.ui.evidence, { date: formatDate(first.verifiedAt, t.locale) })}
        </p>
      )}
    </div>
  );
}
