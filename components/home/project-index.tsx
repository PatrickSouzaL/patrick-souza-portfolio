import { Eyebrow } from "@/components/eyebrow";
import { Icon } from "@/components/icon";
import type { Dictionary } from "@/content/dictionary";
import { miniatures, tiles } from "./miniatures";
import { Rotation } from "./rotation";

/** Os três projetos em três linhas, para quem só vai passar os olhos. A prova de cada um se reveza, ou vem no hover e no foco. */
export function ProjectIndex({ t }: { t: Dictionary }) {
  const { cases } = t;
  return (
    <section id="projetos" className="section" aria-labelledby="projetos-titulo">
      <div className="shell">
        <Eyebrow t={t} id="projetos" />
        <Rotation rows={cases.length} className="project-index grid-12 mt-5 items-center gap-y-6 lg:mt-6">
          <div className="col-span-12 lg:col-span-7">
            <h2 id="projetos-titulo" className="display-2" data-reveal="">
              {t.ui.projects.title}
            </h2>
            <ol className="thread rail mt-1 lg:mt-5">
              {cases.map((item) => (
                <li key={item.slug} data-now="true">
                  <span aria-hidden="true" className="thread-node" />
                  <a href={`#${item.slug}`} className="row-light flex items-center gap-4 py-3 pl-8 lg:py-7 lg:pr-4 lg:pl-11">
                    <span className="min-w-0 flex-1">
                      <span className="block text-[1.25rem] leading-snug font-semibold tracking-tight lg:text-[1.75rem]">{item.name}</span>
                      <span className="mt-1 block leading-normal text-soft">{item.tagline}</span>
                    </span>
                    <span aria-hidden="true" className="lg:hidden">
                      {tiles[item.slug]?.(t)}
                    </span>
                    <Icon name="arrow" className="nudge size-6 rotate-90 text-mute max-lg:hidden" />
                    <span aria-hidden="true" className="turn-bar" />
                  </a>
                </li>
              ))}
            </ol>
          </div>
          <div aria-hidden="true" data-reveal="" className="glow hidden lg:col-span-5 lg:block">
            <div className="stage">
              {cases.map((item) => (
                <div key={item.slug} className="proof panel p-6 text-base">
                  {miniatures[item.slug]?.(t)}
                </div>
              ))}
            </div>
          </div>
        </Rotation>
      </div>
    </section>
  );
}
