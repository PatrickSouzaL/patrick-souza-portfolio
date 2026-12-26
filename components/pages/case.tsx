import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { EvidenceList } from "@/components/evidence-list";
import { ExternalLink } from "@/components/external-link";
import { ForgeDemo } from "@/components/forge-demo";
import { GateFigure } from "@/components/gate-figure";
import { Icon } from "@/components/icon";
import ReportTabs from "@/components/report/report-tabs";
import { ToolCode } from "@/components/report/tool-code";
import { Sheen } from "@/components/sheen";
import { SceneStill } from "@/components/system/scene-still";
import { WindowBar } from "@/components/window-bar";
import type { SceneName } from "@/components/field/scenes";
import type { Dictionary, Project } from "@/content/dictionary";
import { localPath } from "@/lib/locale";

const figures: Record<Project["figure"], (t: Dictionary) => ReactNode> = {
  gate: (t) => <GateFigure t={t} />,
  forge: (t) => <ForgeDemo forge={t.forge} text={t.ui.forge} locale={t.locale} />,
  report: (t) => <ReportTabs report={t.report} text={t.ui.report} locale={t.locale} code={<ToolCode t={t} />} />,
};

/** A formação do fundo vivo é a mesma da seção do projeto na home. */
const scenes: Record<Project["figure"], SceneName> = { gate: "trampo", forge: "lancaqi", report: "disk" };

/** Um projeto por dentro: problema, solução, uma prova que se mexe, decisões com o preço de cada uma e o que falta. */
export function CasePage({ t, item }: { t: Dictionary; item: Project }) {
  const text = t.ui.case;
  const figure = text.figures[item.figure];
  const next = t.cases[(t.cases.indexOf(item) + 1) % t.cases.length]!;

  return (
    <main id="conteudo">
      <article data-stop={item.slug} data-scene={scenes[item.figure]} className="relative isolate">
        <SceneStill scene={scenes[item.figure]} eager />
        <header className="shell pt-28 md:pt-40 lg:pt-44">
          <h1 data-quiet="" data-plane="12" className="display-1 relative z-1 w-fit">
            {item.name}
          </h1>
          <div className="grid-12 mt-6 gap-y-10">
            <div data-quiet="" data-plane="5" className="over-still col-span-12 lg:col-span-7">
              <p className="prose-line lead">{item.definition}</p>
              <p className="status prose-line mt-4 text-note">{item.status}</p>
              <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-3">
                <ExternalLink data-magnet="" href={item.links.repo} hint={t.ui.newTab} className="cta">
                  {text.code} <Icon name="external" />
                </ExternalLink>
                {item.links.live && (
                  <ExternalLink data-magnet="" href={item.links.live.href} hint={t.ui.newTab} className="quiet-button">
                    {item.links.live.label} <Icon name="external" />
                  </ExternalLink>
                )}
              </div>
            </div>
            <aside data-quiet="" data-plane="8" className="over-still col-span-12 sm:col-span-9 lg:col-span-4 lg:col-start-9" aria-label={text.evidence}>
              <EvidenceList t={t} items={item.evidence} />
            </aside>
          </div>
        </header>

        {item.shot && (
          <figure className="shell pt-12 lg:pt-20">
            <div data-rise="" className="lifted">
              <span data-plane="4" className="shade" />
              <div data-plane="10">
                <div data-tilt="4" data-lean="1.5" className="tilt">
                  <div className="panel overflow-hidden">
                    <WindowBar address={item.links.live ? new URL(item.links.live.href).host : item.name} />
                    <div data-lens="lupa">
                      <Image
                        src={item.shot.src}
                        alt={item.shot.alt}
                        width={item.shot.width}
                        height={item.shot.height}
                        quality={82}
                        sizes="(min-width: 1440px) 1296px, 92vw"
                        className="h-auto w-full"
                      />
                    </div>
                  </div>
                  <Sheen />
                </div>
              </div>
            </div>
            <figcaption data-quiet="" className="mt-4 text-note text-mute">
              {item.shot.caption}
            </figcaption>
          </figure>
        )}

        <section className="shell grid-12 gap-y-6 pt-20 lg:pt-28" aria-labelledby="problema">
          <h2 id="problema" data-title="" data-quiet="" className="display-2 relative z-1 col-span-12 lg:col-span-4">
            {text.problem}
          </h2>
          <div data-reveal="" data-quiet="" className="over-still col-span-12 space-y-5 lg:col-span-8">
            {item.problem.map((paragraph) => (
              <p key={paragraph} className="prose-line">
                {paragraph}
              </p>
            ))}
          </div>
        </section>

        <section className="shell grid-12 gap-y-8 pt-20 lg:pt-28" aria-labelledby="solucao">
          <h2 id="solucao" data-title="" data-quiet="" className="display-2 col-span-12 lg:col-span-4">
            {text.how}
          </h2>
          <ol data-quiet="" className="col-span-12 lg:col-span-8">
            {item.approach.map((paragraph, index) => (
              <li key={paragraph} data-reveal="" className="flex gap-6 border-t border-ink/12 py-6 first:border-t-0 first:pt-0">
                <span aria-hidden="true" className="font-mono text-[1.125rem] leading-[1.5] font-bold">
                  {index + 1}
                </span>
                <p className="prose-line">{paragraph}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="section mt-12 lg:mt-20" aria-labelledby="figura">
          <div className="shell">
            <div data-reveal="" data-quiet="" className="max-w-[46rem]">
              <h2 id="figura" className="display-2 max-w-[24ch]">
                {figure.title}
              </h2>
              <p className="prose-line mt-5 mb-8 text-soft lg:mb-12">{figure.text}</p>
            </div>
            {figures[item.figure](t)}
          </div>
        </section>

        <section className="shell pt-10 lg:pt-14" aria-labelledby="decisoes">
          <h2 id="decisoes" data-title="" data-quiet="" className="display-2 w-fit">
            {text.decisions}
          </h2>
          <ol data-quiet="" className="mt-10">
            {item.decisions.map((decision) => (
              <li key={decision.title} data-reveal="" className="grid-12 gap-y-3 border-t border-ink/12 py-8">
                <h3 className="display-3 col-span-12 lg:col-span-4">{decision.title}</h3>
                <p className="col-span-12 lg:col-span-4">{decision.reason}</p>
                <p className="col-span-12 text-soft lg:col-span-4">
                  <strong className="text-ink">{text.price} </strong>
                  {decision.tradeoff}
                </p>
              </li>
            ))}
          </ol>
        </section>

        <div className="shell grid-12 gap-y-16 pt-20 lg:pt-28">
          <section data-quiet="" className="col-span-12 lg:col-span-6" aria-labelledby="limites">
            <h2 id="limites" data-reveal="" className="display-2">
              {text.limits}
            </h2>
            <ul className="mt-8">
              {item.limits.map((limit) => (
                <li key={limit} data-reveal="" className="prose-line border-t border-ink/12 py-5">
                  {limit}
                </li>
              ))}
            </ul>
          </section>
          <section data-quiet="" className="col-span-12 lg:col-span-5 lg:col-start-8" aria-labelledby="stack">
            <h2 id="stack" data-reveal="" className="display-2">
              {text.stack}
            </h2>
            <dl className="mt-8">
              {item.stack.map((layer) => (
                <div key={layer.layer} data-reveal="" className="grid gap-x-6 gap-y-2 border-t border-ink/12 py-4 sm:grid-cols-[8rem_1fr]">
                  <dt className="pt-1 text-note text-mute">{layer.layer}</dt>
                  <dd className="flex flex-wrap gap-2">
                    {layer.items.map((name) => (
                      <span key={name} className="tag">
                        {name}
                      </span>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </article>

      <nav className="shell pt-24 pb-24 lg:pt-32 lg:pb-28" aria-label={text.next}>
        <Link href={localPath(t.locale, `/cases/${next.slug}`)} data-reveal="" data-quiet="" className="row-light flex items-center justify-between gap-8 border-t border-ink/14 py-8">
          <span>
            <span className="block text-note text-mute">{text.next}</span>
            <span className="display-2 mt-1 block">{next.name}</span>
            <span className="mt-2 block">{next.tagline}</span>
          </span>
          <Icon name="arrow" className="nudge size-8" />
        </Link>
      </nav>
    </main>
  );
}
