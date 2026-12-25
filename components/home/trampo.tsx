import { EvidenceList } from "@/components/evidence-list";
import { Fold } from "@/components/fold";
import { GateFigure } from "@/components/gate-figure";
import type { IconName } from "@/components/icon";
import { TrampoIsland } from "@/components/islands";
import { ProjectHead } from "@/components/project-head";
import { TopicText } from "@/components/topic-text";
import type { Dictionary, Project } from "@/content/dictionary";

const surfaceIcons: readonly IconName[] = ["browser", "panel", "server"];
const topicIcons: readonly IconName[] = ["search", "lock", "wallet"];

export function Trampo({ t, item }: { t: Dictionary; item: Project }) {
  return (
    <section id={item.slug} className="section band" aria-labelledby={`${item.slug}-titulo`}>
      <div className="shell">
        <ProjectHead t={t} item={item}>
          <ul className="col-span-12 lg:col-span-5">
            {t.surfaces.map((surface, index) => (
              <li key={surface.name} data-reveal="" data-cascade="" className="border-t border-ink/11 lg:py-5 lg:first:border-t-0 lg:first:pt-1">
                <Fold title={surface.name} icon={surfaceIcons[index]} className="fold-indent">
                  <p className="font-mono text-code text-mute">{surface.tech.join(" · ")}</p>
                  <p className="mt-1 pb-5 leading-normal text-soft lg:pb-0">{surface.text}</p>
                </Fold>
              </li>
            ))}
          </ul>
        </ProjectHead>

        <div className="mt-7 lg:mt-14">
          <h3 data-reveal="" className="display-3 mb-2 lg:mb-4">
            {t.ui.trampo.how}
          </h3>
          <TrampoIsland demo={t.demo} text={t.ui.demo} />
        </div>

        <div className="grid-12 mt-7 gap-y-6 lg:mt-16">
          <div className="col-span-12 lg:col-span-8">
            {item.topics.map((topic, index) => (
              <div key={topic.title} data-reveal="" data-cascade="" className="border-t border-ink/11 lg:py-7">
                <Fold title={topic.title} icon={topicIcons[index]} className="fold-row">
                  <TopicText items={topic.items} />
                </Fold>
              </div>
            ))}
          </div>
          <div data-reveal="" className="col-span-12 lg:col-span-4">
            <EvidenceList t={t} items={item.evidence} layout="grade" />
          </div>
        </div>

        <div data-reveal="" className="panel mt-6 px-5 sm:px-8 lg:mt-16 lg:p-10">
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
