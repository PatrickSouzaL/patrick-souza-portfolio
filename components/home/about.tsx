import Image from "next/image";
import type { Mark } from "@/components/about/trail";
import { Eyebrow } from "@/components/eyebrow";
import { PortraitIsland, TrailIsland } from "@/components/islands";
import { SceneStill } from "@/components/system/scene-still";
import type { Dictionary } from "@/content/dictionary";
import type { Milestone } from "@/content/schema";
import { formatMonth } from "@/lib/format";
import type { Locale } from "@/lib/locale";
import { timeline } from "@/lib/timeline";

const period = ({ start, end }: Milestone, locale: Locale) =>
  [start, end].flatMap((month) => (month ? formatMonth(month, locale) : [])).join(" – ");

/**
 * O retrato vem do conteúdo (`profile.portrait`): para trocar a foto, basta o arquivo e as medidas de lá. Os pinos do
 * fundo leem a mesma imagem (`data-pins`).
 */
export function About({ t }: { t: Dictionary }) {
  const { profile, locale } = t;
  const text = t.ui.about;
  const { portrait } = profile;
  const marks = timeline(t.milestones, t.certifications).map(
    (item): Mark => ({
      id: `${item.start}-${item.title}`,
      period: period(item, locale),
      year: item.start.slice(0, 4),
      kind: text.kinds[item.kind],
      title: item.title,
      place: item.place,
      detail: item.detail,
      now: item.end === "atual",
    }),
  );
  return (
    <section id="sobre" data-stop="sobre" className="section about" aria-labelledby="sobre-titulo">
      <SceneStill scene="about" />
      <div className="shell">
        <div data-scene="portrait" data-lead="" data-warm="" className="cover about-cover">
          <Eyebrow t={t} id="sobre" />
          <div className="about-grid">
            <figure data-depth="0.06" className="about-photo">
              <div data-plane="16">
                <PortraitIsland depth={portrait.depth}>
                  <Image
                    src={portrait.src}
                    width={portrait.width}
                    height={portrait.height}
                    alt={portrait.alt}
                    quality={82}
                    sizes="(min-width: 1024px) 28rem, 13rem"
                    data-pins=""
                  />
                </PortraitIsland>
              </div>
            </figure>
            <div data-plane="5" data-quiet="" className="about-text">
              <h2 id="sobre-titulo" data-title="" className="cover-title">
                {text.title}
              </h2>
              <p data-reveal="" className="prose-line mt-3 lg:lead lg:mt-5">
                {profile.about}
              </p>
              <dl className="about-facts">
                {profile.facts.map((fact) => (
                  <div key={fact.label} data-reveal="" data-cascade="">
                    <dt className="text-mute">{fact.label}</dt>
                    <dd>{fact.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </div>
      </div>
      <TrailIsland marks={marks} label={text.trail} pager={t.ui.pager} />
    </section>
  );
}
