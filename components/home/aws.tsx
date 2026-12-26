import { ExternalLink } from "@/components/external-link";
import { Eyebrow } from "@/components/eyebrow";
import { Fold } from "@/components/fold";
import { Icon, type IconName } from "@/components/icon";
import { BadgeIsland, FailoverIsland } from "@/components/islands";
import { SceneStill } from "@/components/system/scene-still";
import { TopicText } from "@/components/topic-text";
import type { Dictionary } from "@/content/dictionary";
import { fill } from "@/lib/fill";
import { formatDate } from "@/lib/format";

const labIcons: readonly IconName[] = ["shield", "network", "terminal"];
/** O nome oficial é longo para o cabeçalho de um acordeão. Ele aparece inteiro logo acima, no selo. */
const short = (name: string) => name.replace("AWS Certified ", "");

/** "Identidade: IAM com…" vira um termo em destaque e a explicação embaixo. */
function Studied({ text }: { text: string }) {
  const cut = text.indexOf(":");
  return (
    <li className="topic-cell">
      {cut > 0 && <strong className="block leading-snug">{text.slice(0, cut)}</strong>}
      <span className={cut > 0 ? "mt-0.5 block text-base leading-normal text-soft" : "text-base leading-normal"}>{cut > 0 ? sentence(text.slice(cut + 1)) : text}</span>
    </li>
  );
}

function sentence(text: string) {
  const clean = text.trim();
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

export function Aws({ t }: { t: Dictionary }) {
  const { aws, certifications, locale } = t;
  const text = t.ui.aws;
  const verified = certifications.filter((item) => item.kind === "verificada");
  const declared = certifications.filter((item) => item.kind === "declarada");
  return (
    <section id="aws" data-stop="aws" data-scene="aws" className="section" aria-labelledby="aws-titulo">
      <SceneStill scene="aws" />
      <div className="shell">
        <div data-warm="" className="cover">
          <Eyebrow t={t} id="aws" />
          <div data-plane="8" data-quiet="" className="mt-5 lg:mt-7 lg:w-fit">
            <h2 id="aws-titulo" data-title="" className="cover-title">
              {text.title}
            </h2>
            <p data-reveal="" className="lead mt-3 max-w-[44ch] text-soft lg:mt-4">
              {aws.intro}
            </p>
          </div>
          <ul className="badges">
            {verified.map((item, index) => (
              <li key={item.name} data-reveal="" data-cascade="">
                {/* Cada selo está a uma distância da câmera, e a sombra dele fica no chão. */}
                <div data-depth={index === 0 ? "0.12" : "0.05"} className="lifted">
                  <span aria-hidden="true" data-plane="4" className="shade-floor" />
                  <div data-plane={index === 0 ? "26" : "17"}>
                    <BadgeIsland badge={item.badge} href={item.verifyUrl} label={fill(text.verifyOf, { name: item.name })} hint={t.ui.newTab} />
                  </div>
                </div>
                <div data-plane="6" data-quiet="" className="over-still mt-4 lg:mt-0">
                  <h3 className="text-base leading-snug font-semibold text-balance lg:text-title">{item.name}</h3>
                  <p className="mt-1 text-note text-mute max-lg:hidden">
                    {fill(text.dates, { issued: formatDate(item.issuedAt, locale), expires: formatDate(item.expiresAt, locale) })}
                  </p>
                  <ExternalLink href={item.verifyUrl} hint={t.ui.newTab} className="text-link tap gap-1.5 text-control text-ink">
                    {text.verify} <Icon name="external" className="size-4.5" />
                  </ExternalLink>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-7 lg:mt-0">
          <FailoverIsland data={aws.failover} tilt={t.ui.system.tilt} />
        </div>

        <div data-quiet="" className="exams">
          {verified.map((item) => (
            <article key={item.name} aria-label={item.name} className="max-lg:border-t max-lg:border-ink/11">
              <Fold bare title={fill(text.inside, { name: short(item.name) })}>
                <div className="pb-4 lg:pb-0">
                  <h3 className="display-3 max-lg:hidden">{item.name}</h3>
                  <p className="mt-1 lg:lead lg:mt-2">{item.summary}</p>
                  <p className="mt-2 text-note text-mute lg:hidden">
                    {fill(text.dates, { issued: formatDate(item.issuedAt, locale), expires: formatDate(item.expiresAt, locale) })}
                  </p>
                  <h4 className="mt-4 font-semibold lg:mt-6">{aws.studied}</h4>
                  <ul className="mt-1">
                    {item.studied.map((text) => (
                      <Studied key={text} text={text} />
                    ))}
                  </ul>
                  <div className="mt-3 border-l-2 border-accent pl-4 lg:mt-4">
                    <h4 className="font-semibold">{item.applied.title}</h4>
                    <p className="prose-line mt-0.5 text-soft">{item.applied.text}</p>
                  </div>
                </div>
              </Fold>
            </article>
          ))}
        </div>

        <div data-quiet="" className="max-lg:border-t max-lg:border-ink/11 lg:mt-16">
          <Fold bare title={text.labs}>
            <h3 className="display-3 max-lg:hidden">{text.labs}</h3>
            <p className="prose-line text-soft lg:mt-1 lg:mb-5">{aws.labsNote}</p>
            {aws.labs.map((topic, index) => (
              <div key={topic.title} className="topic-row lab-row">
                <h4 className="flex items-center gap-3.5 font-semibold lg:text-title">
                  <span className="anchor max-lg:hidden">
                    <Icon name={labIcons[index]!} />
                  </span>
                  {topic.title}
                </h4>
                <TopicText items={topic.items} />
              </div>
            ))}
          </Fold>
        </div>

        <div data-quiet="" className="border-t border-ink/11 lg:mt-2">
          <Fold bare title={text.others}>
            <p className="prose-line pb-4 text-soft lg:pt-5 lg:pb-0">
              <strong className="text-ink">{text.also} </strong>
              {declared.map((item) => `${item.name} (${item.issuer})`).join(", ")}.
            </p>
          </Fold>
        </div>
      </div>
    </section>
  );
}
