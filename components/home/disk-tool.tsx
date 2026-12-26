import { EvidenceList } from "@/components/evidence-list";
import type { IconName } from "@/components/icon";
import { ReportIsland } from "@/components/islands";
import { ProjectHead } from "@/components/project-head";
import { ToolCode } from "@/components/report/tool-code";
import { SceneStill } from "@/components/system/scene-still";
import { Topics } from "@/components/topics";
import type { Dictionary, Project } from "@/content/dictionary";

const topicIcons: readonly IconName[] = ["disk", "gauge", "memory", "rules"];

export function DiskTool({ t, item }: { t: Dictionary; item: Project }) {
  return (
    <section id={item.slug} data-stop={item.slug} data-scene="disk" className="section" aria-labelledby={`${item.slug}-titulo`}>
      <SceneStill scene="disk" />
      <div className="shell">
        <ProjectHead t={t} item={item} inside={t.ui.project.about}>
          <div data-reveal="" data-quiet="" className="max-w-[36rem] pb-3 lg:mt-9">
            <EvidenceList t={t} items={item.evidence} layout="grade" />
          </div>
        </ProjectHead>

        <div className="mt-5 lg:mt-0">
          <ReportIsland report={t.report} text={t.ui.report} locale={t.locale} code={<ToolCode t={t} />} />
        </div>

        <div data-reveal="" className="lg:mt-14">
          <Topics title={t.ui.report.topics} items={item.topics} icons={topicIcons} layout="colunas" />
        </div>
      </div>
    </section>
  );
}
