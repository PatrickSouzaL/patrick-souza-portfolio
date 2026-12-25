import Image from "next/image";
import { EvidenceList } from "@/components/evidence-list";
import { Fold } from "@/components/fold";
import { Icon, type IconName } from "@/components/icon";
import { ApprovalIsland } from "@/components/islands";
import { ProjectHead } from "@/components/project-head";
import { TopicText } from "@/components/topic-text";
import { WindowBar } from "@/components/window-bar";
import type { Dictionary, Project } from "@/content/dictionary";

const topicIcons: readonly IconName[] = ["shield", "layers"];
const ZOOM = "tela-lancaqi";

export function LancaQi({ t, item }: { t: Dictionary; item: Project }) {
  const text = t.ui.lancaqi;
  const [problem, ...topics] = item.topics;
  const { shot } = item;
  return (
    <section id={item.slug} className="section" aria-labelledby={`${item.slug}-titulo`}>
      <div className="shell">
        <ProjectHead t={t} item={item}>
          {problem && (
            <div data-reveal="" className="col-span-12 max-lg:border-y max-lg:border-ink/11 lg:col-span-4 lg:col-start-9 lg:pt-2">
              <Fold title={problem.title} icon="files">
                <div className="lg:mt-4">
                  <TopicText items={problem.items} />
                </div>
              </Fold>
            </div>
          )}
        </ProjectHead>

        <div className="grid-12 mt-6 items-start gap-y-5 lg:mt-12">
          {shot && (
            <figure data-reveal="" className="col-span-12 lg:col-span-9">
              <div className="glow">
                <div className="panel overflow-hidden">
                  <WindowBar address="lanca-qi.vercel.app" />
                  <div className="shot">
                    <Image
                      src={shot.src}
                      alt={shot.alt}
                      width={shot.width}
                      height={shot.height}
                      quality={82}
                      sizes="(min-width: 1440px) 960px, (min-width: 1024px) 70vw, 1200px"
                    />
                  </div>
                </div>
              </div>
              <figcaption className="mt-3 flex items-center justify-between gap-4 text-base text-mute">
                {shot.caption}
                <button type="button" popoverTarget={ZOOM} className="quiet-button min-h-12 shrink-0 px-4 text-ink lg:hidden">
                  <Icon name="zoom" /> {text.enlarge}
                  <span className="sr-only">: {shot.alt}</span>
                </button>
              </figcaption>
            </figure>
          )}
          <div data-reveal="" className="col-span-12 lg:order-first lg:col-span-3 lg:pr-4">
            <EvidenceList t={t} items={item.evidence} layout="coluna" />
          </div>
        </div>

        {shot && (
          <div id={ZOOM} popover="auto" role="dialog" aria-label={t.queue.zoom} className="zoom">
            <div className="flex items-center justify-between gap-4 py-2 pr-2 pl-4">
              <p className="font-semibold">{shot.caption}</p>
              <button type="button" popoverTarget={ZOOM} popoverTargetAction="hide" className="quiet-button min-h-11 w-11 shrink-0 justify-center px-0">
                <Icon name="cross" />
                <span className="sr-only">{text.close}</span>
              </button>
            </div>
            <div tabIndex={0} role="region" aria-label={shot.alt} className="overflow-auto overscroll-contain">
              <Image src={shot.src} alt="" width={shot.width} height={shot.height} quality={82} sizes="1200px" className="w-[75rem] max-w-none" />
            </div>
          </div>
        )}

        <div className="blueprint mt-7 lg:mt-16">
          <h3 data-reveal="" className="display-3 mb-4 lg:mb-7">
            {text.path}
          </h3>
          <ApprovalIsland queue={t.queue} steps={t.flow} text={t.ui.flow} locale={t.locale} />
        </div>

        <div className="mt-7 lg:mt-14">
          {topics.map((topic, index) => (
            <div key={topic.title} data-reveal="" data-cascade="" className="border-t border-ink/11 lg:py-7">
              <Fold title={topic.title} icon={topicIcons[index]} className="fold-row">
                <TopicText items={topic.items} />
              </Fold>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
