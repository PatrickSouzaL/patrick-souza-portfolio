import type { Topic } from "@/content/schema";
import { Fold } from "./fold";
import { Icon, type IconName } from "./icon";
import { TopicText } from "./topic-text";

interface TopicsProps {
  /** O que o acordeão do celular diz que tem dentro: ele abre todos os assuntos de uma vez. */
  title: string;
  items: readonly Topic[];
  icons: readonly IconName[];
  /** Título ao lado do texto, ou em cima dele, em duas colunas. */
  layout?: "linhas" | "colunas";
}

/** Os assuntos de um projeto. No computador, todos à vista; no celular, uma linha que diz o que há dentro. */
export function Topics({ title, items, icons, layout = "linhas" }: TopicsProps) {
  return (
    <div data-quiet="" className="max-lg:border-t max-lg:border-ink/11">
      <Fold bare title={title}>
        <ul className={layout === "colunas" ? "topics-pairs" : ""}>
          {items.map((topic, index) => (
            <li key={topic.title} className={`topic-row ${layout === "linhas" ? "lab-row" : ""}`}>
              <h3 className="flex items-center gap-3.5 text-[1.125rem] font-semibold lg:text-[1.375rem]">
                <span className="anchor max-lg:hidden">
                  <Icon name={icons[index]!} />
                </span>
                {topic.title}
              </h3>
              <div className={`mt-1.5 ${layout === "linhas" ? "lg:mt-0" : "lg:mt-4"}`}>
                <TopicText items={topic.items} />
              </div>
            </li>
          ))}
        </ul>
      </Fold>
    </div>
  );
}
