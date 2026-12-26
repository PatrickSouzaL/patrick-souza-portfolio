import { Eyebrow } from "@/components/eyebrow";
import { Icon } from "@/components/icon";
import type { Dictionary } from "@/content/dictionary";
import { ExpandAll } from "@/components/expand-all";
import { Sheen } from "@/components/sheen";
import { SceneStill } from "@/components/system/scene-still";
import { miniatures, tiles } from "./miniatures";
import { Rotation } from "./rotation";

/** Os três projetos em três linhas, para quem só vai passar os olhos. A prova de cada um se reveza, ou vem no hover e no foco. */
export function ProjectIndex({ t }: { t: Dictionary }) {
  const { cases } = t;
  return (
    <section id="projetos" data-stop="projetos" data-scene="projects" className="section" aria-labelledby="projetos-titulo">
      <SceneStill scene="projects" />
      <div data-warm="" className="shell cover">
        <Eyebrow t={t} id="projetos" />
        <Rotation rows={cases.length} className="project-index grid-12 mt-5 items-center gap-y-6 lg:mt-6">
          <div data-quiet="" className="col-span-12 lg:col-span-7">
            <div data-plane="9">
              <h2 id="projetos-titulo" data-title="" className="cover-title">
                {t.ui.projects.title}
              </h2>
            </div>
            <ol className="thread rail mt-1 lg:mt-5">
              {cases.map((item) => (
                <li key={item.slug} data-now="true">
                  <span aria-hidden="true" className="thread-node" />
                  <a href={`#${item.slug}`} className="row-light flex items-center gap-3 py-2.5 pl-8 lg:py-6 lg:pr-4 lg:pl-11">
                    <span className="min-w-0 flex-1">
                      <span className="block text-title leading-snug font-semibold tracking-tight lg:text-[1.5rem]">{item.name}</span>
                      <span className="mt-0.5 block text-base leading-normal text-soft">{item.tagline}</span>
                    </span>
                    <span aria-hidden="true" data-tilt="12" className="tilt lg:hidden">
                      {tiles[item.slug]?.(t)}
                      <Sheen />
                    </span>
                    <Icon name="arrow" className="nudge size-6 rotate-90 text-mute max-lg:hidden" />
                    <span aria-hidden="true" className="turn-bar" />
                  </a>
                </li>
              ))}
            </ol>
            <ExpandAll text={t.ui.expand} />
          </div>
          <div aria-hidden="true" data-reveal="" className="glow hidden lg:col-span-5 lg:block">
            <div data-depth="0.09" className="lifted">
              <span data-plane="7" className="shade" />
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
          </div>
        </Rotation>
      </div>
    </section>
  );
}
