import { EvidenceList } from "@/components/evidence-list";
import { Fold } from "@/components/fold";
import type { IconName } from "@/components/icon";
import { ReportIsland } from "@/components/islands";
import { ProjectHead } from "@/components/project-head";
import { ToolCode } from "@/components/report/tool-code";
import { TopicText } from "@/components/topic-text";
import type { Dictionary, Project } from "@/content/dictionary";

const topicIcons: readonly IconName[] = ["disk", "gauge", "memory", "rules"];

export function DiskTool({ t, item }: { t: Dictionary; item: Project }) {
  return (
    <section id={item.slug} className="section band" aria-labelledby={`${item.slug}-titulo`}>
      <div className="shell">
        <ProjectHead t={t} item={item}>
          <div data-reveal="" className="col-span-12 lg:col-span-4 lg:col-start-9">
            <EvidenceList t={t} items={item.evidence} />
          </div>
        </ProjectHead>

        <div className="glow mt-6 lg:mt-11">
          <ReportIsland report={t.report} text={t.ui.report} locale={t.locale} code={<ToolCode t={t} />} />
        </div>

        <ul className="mt-6 grid gap-x-12 md:grid-cols-2 lg:mt-14 lg:gap-y-9">
          {item.topics.map((topic, index) => (
            <li key={topic.title} data-reveal="" data-cascade="" className="border-t border-ink/11 lg:pt-6">
              <Fold title={topic.title} icon={topicIcons[index]}>
                <div className="lg:mt-4">
                  <TopicText items={topic.items} />
                </div>
              </Fold>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
