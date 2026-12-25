import Image from "next/image";
import { Eyebrow } from "@/components/eyebrow";
import type { Dictionary } from "@/content/dictionary";
import type { Milestone } from "@/content/schema";
import { formatMonth } from "@/lib/format";
import type { Locale } from "@/lib/locale";
import { timeline } from "@/lib/timeline";

const period = ({ start, end }: Milestone, locale: Locale) =>
  [start, end].flatMap((month) => (month ? formatMonth(month, locale) : [])).join(" – ");

/**
 * O retrato vem do conteúdo (`profile.portrait`): para trocar a foto, basta o arquivo e as medidas de lá. A camada em
 * cinza fica por baixo, e a colorida aparece por cima conforme a leitura avança.
 */
export function About({ t }: { t: Dictionary }) {
  const { profile, locale } = t;
  const text = t.ui.about;
  const { portrait } = profile;
  const picture = { src: portrait.src, width: portrait.width, height: portrait.height, quality: 82, sizes: "(min-width: 1024px) 28rem, 11rem" };
  return (
    <section id="sobre" className="section about" aria-labelledby="sobre-titulo">
      <div className="shell">
        <Eyebrow t={t} id="sobre" />
        <div className="grid-12 mt-5 gap-y-5 lg:mt-6 lg:grid-rows-[auto_1fr] lg:gap-y-10">
          <div data-reveal="" className="col-span-12 lg:col-span-7 lg:col-start-6">
            <h2 id="sobre-titulo" className="display-2">
              {text.title}
            </h2>
            <p className="lead mt-3 lg:mt-4">{profile.about}</p>
          </div>

          <figure data-reveal="" className="col-span-12 lg:sticky lg:top-28 lg:col-span-4 lg:row-span-2 lg:row-start-1 lg:self-start">
            <div className="glow mx-auto w-40 [--glow:12%] [--glow-inset:-30%] lg:w-auto">
              <div className="portrait">
                <Image {...picture} alt={portrait.alt} />
                <Image {...picture} alt="" aria-hidden="true" className="portrait-color" />
              </div>
            </div>
            <figcaption className="mt-3 lg:mt-5">
              <p className="display-3 max-lg:text-center">{profile.name}</p>
              <dl className="mt-2 grid grid-cols-2 gap-x-5 text-base leading-snug lg:block">
                {profile.facts.map((fact) => (
                  <div key={fact.label} className="border-t border-ink/11 py-2 lg:flex lg:py-2.5 lg:justify-between lg:gap-6">
                    <dt className="shrink-0 text-mute">{fact.label}</dt>
                    <dd className="lg:text-right">{fact.value}</dd>
                  </div>
                ))}
              </dl>
            </figcaption>
          </figure>

          <ol data-ambient="servidor" className="thread timeline col-span-12 lg:col-span-7 lg:col-start-6">
            {timeline(t.milestones, t.certifications).map((item) => (
              <li key={`${item.start}-${item.title}`} data-now={item.end === "atual"}>
                <span aria-hidden="true" className="thread-node" />
                <p className="text-base leading-snug text-mute">
                  <span className="text-ink">{period(item, locale)}</span> · {text.kinds[item.kind]}
                </p>
                <h3 className="mt-0.5 text-[1.125rem] lg:mt-1 leading-snug font-semibold tracking-tight lg:text-[1.375rem]">{item.title}</h3>
                <p className="mt-0.5 leading-snug">{item.place}</p>
                {item.detail && <p className="prose-line mt-1 leading-normal text-soft lg:mt-1.5">{item.detail}</p>}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
