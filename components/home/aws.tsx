import { Eyebrow } from "@/components/eyebrow";
import { Fold } from "@/components/fold";
import { Icon, type IconName } from "@/components/icon";
import { BadgeIsland } from "@/components/islands";
import { TopicText } from "@/components/topic-text";
import type { Dictionary } from "@/content/dictionary";
import { fill } from "@/lib/fill";
import { formatDate } from "@/lib/format";
import { AwsNetwork } from "./aws-network";

const labIcons: readonly IconName[] = ["shield", "network", "terminal"];

/** "Identidade: IAM com…" vira um termo em destaque e a explicação embaixo. */
function Studied({ text }: { text: string }) {
  const cut = text.indexOf(":");
  return (
    <li data-reveal="" data-cascade="" className="topic-cell">
      {cut > 0 && <strong className="block leading-snug">{text.slice(0, cut)}</strong>}
      <span className={cut > 0 ? "mt-1 block leading-normal text-soft" : "leading-normal"}>{cut > 0 ? sentence(text.slice(cut + 1)) : text}</span>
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
    <section id="aws" data-ambient="servidor" className="section" aria-labelledby="aws-titulo">
      <AwsNetwork />
      <div className="shell">
        <Eyebrow t={t} id="aws" />
        <div data-reveal="" className="mt-5 max-w-[50rem] lg:mt-6">
          <h2 id="aws-titulo" className="display-2">
            {text.title}
          </h2>
          <p className="lead mt-3 text-soft lg:mt-4">{aws.intro}</p>
        </div>

        {verified.map((item, index) => {
          const flipped = index % 2 === 1;
          return (
            <article key={item.name} className="grid-12 mt-6 items-start gap-y-3 lg:mt-14" aria-label={item.name}>
              <div data-reveal="" className={`col-span-12 lg:sticky lg:top-28 lg:col-span-3 ${flipped ? "lg:order-2 lg:col-start-10" : ""}`}>
                <div className="glow mx-auto w-24 [--glow:16%] [--glow-inset:-45%] lg:w-[70%]">
                  <BadgeIsland badge={item.badge} href={item.verifyUrl} label={fill(text.verifyOf, { name: item.name })} />
                </div>
              </div>
              <div className={`col-span-12 lg:col-span-8 lg:row-start-1 ${flipped ? "" : "lg:col-start-5"}`}>
                <div data-reveal="" className="max-lg:text-center">
                  <h3 className="text-[clamp(1.375rem,2.2vw,2rem)] leading-tight font-semibold tracking-tight">{item.name}</h3>
                  <p className="lead mt-2">{item.summary}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-4 text-base text-mute max-lg:justify-center max-lg:text-balance">
                    {fill(text.dates, { issued: formatDate(item.issuedAt, locale), expires: formatDate(item.expiresAt, locale) })}
                    <a href={item.verifyUrl} className="text-link tap gap-1.5 text-ink lg:-my-1.5">
                      {text.verify} <Icon name="external" className="size-4.5" />
                    </a>
                  </p>
                </div>
                <div className="mt-2 border-t border-ink/11 lg:mt-3 lg:border-t-0">
                  <Fold title={aws.studied} as="h4" icon="rules" className="fold-quiet">
                    <ul className="topic-cells">
                      {item.studied.map((text) => (
                        <Studied key={text} text={text} />
                      ))}
                    </ul>
                  </Fold>
                </div>
                <div data-reveal="" className="border-y border-ink/11 lg:mt-3 lg:rounded-md lg:border lg:bg-surface lg:px-4.5 lg:py-3">
                  <Fold title={item.applied.title} as="h4" icon="check" className="fold-quiet">
                    <p className="prose-line pb-5 text-soft lg:mt-1 lg:max-w-[80ch] lg:pb-0">{item.applied.text}</p>
                  </Fold>
                </div>
              </div>
            </article>
          );
        })}

        <div className="mt-7 lg:mt-14">
          <h3 data-reveal="" className="display-3">
            {text.labs}
          </h3>
          <p data-reveal="" className="prose-line mt-1 mb-3 text-soft lg:mb-6">
            {aws.labsNote}
          </p>
          {aws.labs.map((topic, index) => (
            <div key={topic.title} data-reveal="" data-cascade="" className="border-t border-ink/11 lg:py-6">
              <Fold title={topic.title} as="h4" icon={labIcons[index]} className="fold-row">
                <TopicText items={topic.items} />
              </Fold>
            </div>
          ))}
        </div>

        <p data-reveal="" className="prose-line border-t border-ink/11 pt-5 text-soft lg:mt-2">
          <strong className="text-ink">{text.also} </strong>
          {declared.map((item) => `${item.name} (${item.issuer})`).join(", ")}.
        </p>
      </div>
    </section>
  );
}
