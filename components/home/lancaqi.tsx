import Image from "next/image";
import { EvidenceList } from "@/components/evidence-list";
import { Fold } from "@/components/fold";
import { Icon, type IconName } from "@/components/icon";
import { ApprovalIsland } from "@/components/islands";
import { ProjectHead } from "@/components/project-head";
import { Sheen } from "@/components/sheen";
import { SceneStill } from "@/components/system/scene-still";
import { TopicText } from "@/components/topic-text";
import { Topics } from "@/components/topics";
import { WindowBar } from "@/components/window-bar";
import type { Dictionary, Project } from "@/content/dictionary";

const topicIcons: readonly IconName[] = ["shield", "layers"];
const ZOOM = "tela-lancaqi";

export function LancaQi({ t, item }: { t: Dictionary; item: Project }) {
  const text = t.ui.lancaqi;
  const [problem, ...topics] = item.topics;
  const { shot } = item;
  return (
    <section id={item.slug} data-stop={item.slug} data-scene="lancaqi" className="section" aria-labelledby={`${item.slug}-titulo`}>
      <SceneStill scene="lancaqi" />
      <div className="shell">
        <ProjectHead t={t} item={item} inside={t.ui.project.about}>
          {problem && (
            <div data-reveal="" data-quiet="" className="max-w-[42rem] border-ink/14 pb-3 lg:mt-9 lg:border-t lg:pt-5">
              <h3 className="mb-2 text-[1.1875rem] font-semibold">{problem.title}</h3>
              <TopicText items={problem.items} />
            </div>
          )}
        </ProjectHead>

        <div className="mt-5 lg:mt-0">
          <ApprovalIsland queue={t.queue} steps={t.flow} attacks={t.attacks} text={t.ui.flow} title={text.path} locale={t.locale} />
        </div>

        <div data-warm="" className="grid-12 mt-6 items-start lg:mt-16">
          {shot && (
            <Fold bare title={text.shot} className="col-span-12 max-lg:border-t max-lg:border-ink/11 lg:col-span-8">
              <figure data-quiet="" className="pb-4 lg:pb-0">
                <div data-rise="" className="lifted">
                  <span data-plane="5" className="shade" />
                  <div data-plane="13">
                    <div data-tilt="5" data-lean="2" className="tilt">
                      <div className="panel overflow-hidden">
                        <WindowBar address="lanca-qi.vercel.app" />
                        <div data-lens="lupa" className="shot">
                          <Image
                            src={shot.src}
                            alt={shot.alt}
                            width={shot.width}
                            height={shot.height}
                            quality={82}
                            sizes="(min-width: 1440px) 860px, (min-width: 1024px) 62vw, 1200px"
                          />
                        </div>
                      </div>
                      <Sheen />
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
            </Fold>
          )}
          <div data-quiet="" className="col-span-12 max-lg:border-t max-lg:border-ink/11 lg:col-span-4">
            <Fold bare title={t.ui.project.evidence}>
              <EvidenceList t={t} items={item.evidence} layout="coluna" />
            </Fold>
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

        <div data-reveal="" className="lg:mt-14">
          <Topics title={text.topics} items={topics} icons={topicIcons} />
        </div>
      </div>
    </section>
  );
}
