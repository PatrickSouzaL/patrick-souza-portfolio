import { EvidenceList } from "@/components/evidence-list";
import { Fold } from "@/components/fold";
import { GateFigure } from "@/components/gate-figure";
import { Icon, type IconName } from "@/components/icon";
import { TrampoIsland } from "@/components/islands";
import { ProjectHead } from "@/components/project-head";
import { SceneStill } from "@/components/system/scene-still";
import { Topics } from "@/components/topics";
import type { Dictionary, Project } from "@/content/dictionary";

const surfaceIcons: readonly IconName[] = ["browser", "panel", "server"];
const topicIcons: readonly IconName[] = ["search", "lock", "wallet"];

export function Trampo({ t, item }: { t: Dictionary; item: Project }) {
  const { trampo, project } = t.ui;
  return (
    <section id={item.slug} data-stop={item.slug} data-scene="trampo" className="section" aria-labelledby={`${item.slug}-titulo`}>
      <SceneStill scene="trampo" />
      <div className="shell">
        <ProjectHead t={t} item={item} inside={trampo.about}>
          <ul data-quiet="" className="parts-row">
            {t.surfaces.map((surface, index) => (
              <li key={surface.name} data-reveal="" data-cascade="">
                <h3 className="flex items-center gap-3 text-[1.125rem] leading-snug font-semibold">
                  <Icon name={surfaceIcons[index]!} className="size-5 text-accent" /> {surface.name}
                </h3>
                <p className="mt-1.5 font-mono text-code text-mute">{surface.tech.join(" · ")}</p>
                <p className="mt-1 text-base leading-normal text-soft">{surface.text}</p>
              </li>
            ))}
          </ul>
        </ProjectHead>

        <div className="mt-4 lg:mt-0">
          <TrampoIsland demo={t.demo} text={t.ui.demo} title={trampo.how} />
        </div>

        <div className="grid-12 mt-6 lg:mt-20 lg:gap-y-6">
          <div data-reveal="" className="col-span-12 lg:col-span-8">
            <Topics title={trampo.topics} items={item.topics} icons={topicIcons} />
          </div>
          <div data-reveal="" data-quiet="" className="col-span-12 max-lg:border-t max-lg:border-ink/11 lg:col-span-4">
            <Fold bare title={project.evidence}>
              <EvidenceList t={t} items={item.evidence} layout="grade" />
            </Fold>
          </div>
        </div>

        <div data-reveal="" className="panel px-5 max-lg:mt-4 sm:px-8 lg:mt-16 lg:p-10">
          <Fold title={t.gate.title}>
            <p className="prose-line mb-7 text-soft lg:mt-3 lg:mb-10">{t.gate.text}</p>
            <div className="pb-6 lg:pb-0">
              <GateFigure t={t} />
            </div>
          </Fold>
        </div>
      </div>
    </section>
  );
}
