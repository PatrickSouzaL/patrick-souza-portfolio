import Link from "next/link";
import type { Dictionary } from "@/content/dictionary";
import { ciRuns, totalTests } from "@/content/suites";
import { fill } from "@/lib/fill";
import { formatCount } from "@/lib/format";
import { ExternalLink } from "../external-link";

/** O perfil em três segundos: onde estou, o que comprova e o que já entreguei. */
export function ProfileCard({ t }: { t: Dictionary }) {
  const { profile, pins } = t;
  const text = t.ui.card;
  const verified = t.certifications.filter((item) => item.kind === "verificada").length;
  return (
    <aside aria-label={text.label} className="panel px-4 pt-4 pb-1.5 sm:px-6 lg:pt-5 lg:pb-3">
      <div className="space-y-2 text-base leading-normal text-soft lg:space-y-2.5 lg:leading-relaxed">
        {profile.intro.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>

      <ul className="mt-3 max-lg:grid max-lg:grid-cols-[4.25rem_1fr_auto] max-lg:gap-x-4 max-lg:border-t max-lg:border-ink/12 max-[23rem]:gap-x-3 max-[22rem]:grid-cols-1 max-[22rem]:pt-1.5 lg:mt-4">
        <li className="border-ink/12 lg:border-t">
          <Link href="#aws" className={fact}>
            <Figure>{verified}×</Figure>
            <span className="text-link text-control leading-snug font-semibold">{text.certified}</span>
          </Link>
        </li>
        <li className="border-ink/12 lg:border-t">
          <Link href="#projetos" className={fact}>
            <Figure>{t.cases.length}</Figure>
            <span className="text-link text-control leading-snug font-semibold">{text.projects}</span>
          </Link>
        </li>
        <li className="border-ink/12 max-lg:contents lg:border-t lg:pt-3.5">
          <span className="flex max-lg:flex-col max-lg:gap-1.5 max-lg:py-3 max-[22rem]:min-h-11 max-[22rem]:flex-row max-[22rem]:items-center max-[22rem]:gap-3 max-[22rem]:py-1 lg:items-baseline lg:gap-4">
            <Figure>{formatCount(totalTests, t.locale)}</Figure>
            <span className="text-control leading-snug">
              <span className="font-semibold max-lg:max-w-[8rem] max-lg:block">{text.tests}</span>
              <span className="block text-note text-mute max-lg:hidden">{pins.wide}</span>
            </span>
          </span>
          <span className="flex flex-wrap items-center gap-x-2 text-note text-mute max-lg:col-span-full max-lg:border-t max-lg:border-ink/12 sm:gap-x-4">
            <span className="w-full pt-2.5 lg:hidden">{pins.phone}</span>
            {text.sources}
            {[ciRuns.trampo, ciRuns.lancaqi].map((run) => (
              <ExternalLink key={run.name} href={run.url} hint={t.ui.newTab} className="text-link tap">
                {fill(text.ci, { name: run.name })}
              </ExternalLink>
            ))}
          </span>
        </li>
      </ul>

      <p className="hidden border-t border-ink/12 py-3 text-note text-mute pointer-fine:block">
        <kbd className="tag mr-2 min-h-7 px-2">Ctrl+K</kbd> {text.keys}
      </p>
    </aside>
  );
}

/** No celular os três números ficam lado a lado, cada um em cima do que ele conta. No menor deles, um por linha, como no computador. */
const fact =
  "flex max-lg:h-full max-lg:flex-col max-lg:gap-1.5 max-lg:py-3 max-[22rem]:min-h-11 max-[22rem]:flex-row max-[22rem]:items-center max-[22rem]:gap-3 max-[22rem]:py-1 lg:min-h-12 lg:items-center lg:gap-4";

function Figure({ children }: { children: React.ReactNode }) {
  return <span className="shrink-0 font-mono text-[1.375rem] leading-none font-bold tracking-tight tabular-nums max-[22rem]:w-[5rem] lg:w-[5.25rem]">{children}</span>;
}
