import { Eyebrow } from "@/components/eyebrow";
import { Icon } from "@/components/icon";
import type { Dictionary } from "@/content/dictionary";
import { fill } from "@/lib/fill";
import { ExpandAll } from "@/components/expand-all";
import { Sheen } from "@/components/sheen";
import { SceneStill } from "@/components/system/scene-still";
import { miniatures, tiles } from "./miniatures";
import { PinRow, Preview, Rotation } from "./rotation";

/**
 * Os três projetos em três linhas, para quem só vai passar os olhos. A prova de cada um se reveza, ou vem no hover e no foco.
 * No computador, clicar na linha fixa a prova, e a seta leva à seção. No celular e sem script, a linha inteira é o link.
 */
export function ProjectIndex({ t }: { t: Dictionary }) {
  const { cases } = t;
  return (
    <section id="projetos" data-stop="projetos" data-scene="projects" className="section" aria-labelledby="projetos-titulo">
      <SceneStill scene="projects" />
      <div data-warm="" className="shell cover">
        <Eyebrow t={t} id="projetos" />
        <Rotation rows={cases.length} className="project-index grid-12 mt-6 items-center gap-y-6 lg:mt-6">
          <div data-quiet="" className="col-span-12 lg:col-span-7">
            <div data-plane="9">
              <h2 id="projetos-titulo" data-title="" className="cover-title">
                {t.ui.projects.title}
              </h2>
            </div>
            <ol className="thread rail mt-3 lg:mt-5">
              {cases.map((item, row) => (
                <li key={item.slug} data-now="true">
                  <span aria-hidden="true" className="thread-node" />
                  <div className="row-light flex items-center gap-3 py-3 pl-8 lg:py-6 lg:pr-4 lg:pl-11">
                    <span id={`indice-${item.slug}`} className="min-w-0 flex-1">
                      <span className="block text-title leading-snug font-semibold tracking-tight lg:text-[1.3125rem]">{item.name}</span>
                      <span className="mt-0.5 block text-base leading-normal text-soft">{item.tagline}</span>
                    </span>
                    <span aria-hidden="true" data-tilt="12" className="tilt lg:hidden">
                      {tiles[item.slug]?.(t)}
                      <Sheen />
                    </span>
                    <PinRow row={row} label={fill(t.ui.projects.pin, { name: item.name })} />
                    <a href={`#${item.slug}`} aria-labelledby={`indice-${item.slug}`} className="row-go">
                      <Icon name="arrow" className="nudge size-6 rotate-90 text-mute max-lg:hidden" />
                    </a>
                    <span aria-hidden="true" className="turn-bar" />
                  </div>
                </li>
              ))}
            </ol>
            <ExpandAll text={t.ui.expand} />
          </div>
          <div data-reveal="" className="glow hidden lg:col-span-5 lg:block">
            <Preview text={t.ui.projects} slugs={cases.map(({ slug }) => slug)}>
              <div className="lifted">
                <span aria-hidden="true" data-plane="7" className="shade" />
                <div data-plane="20">
                  <div data-tilt="9" data-lean="3" className="tilt">
                    <div className="stage">
                      {cases.map((item) => (
                        <div key={item.slug} className="proof panel p-6 text-base">
                          {miniatures[item.slug]?.(t)}
                        </div>
                      ))}
                    </div>
                    <Sheen />
                  </div>
                </div>
              </div>
            </Preview>
          </div>
        </Rotation>
      </div>
    </section>
  );
}
