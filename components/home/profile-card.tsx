import Link from "next/link";
import type { Dictionary } from "@/content/dictionary";
import { ciRuns, totalTests } from "@/content/suites";
import { fill } from "@/lib/fill";
import { formatCount } from "@/lib/format";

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

      <ul className="mt-3 lg:mt-4">
        <li className="border-t border-ink/12">
          <Link href="#aws" className="flex min-h-12 items-center gap-4 lg:min-h-13">
            <Figure>{verified}×</Figure>
            <span className="text-link font-semibold">{text.certified}</span>
          </Link>
        </li>
        <li className="border-t border-ink/12">
          <Link href="#projetos" className="flex min-h-12 items-center gap-4 lg:min-h-13">
            <Figure>{t.cases.length}</Figure>
            <span className="text-link font-semibold">{text.projects}</span>
          </Link>
        </li>
        <li className="border-t border-ink/12 pt-2.5 lg:pt-3.5">
          <span className="flex items-baseline gap-4">
            <Figure>{formatCount(totalTests, t.locale)}</Figure>
            <span className="leading-snug">
              <span className="font-semibold">{text.tests}</span>
              <span className="block text-base text-mute">
                <span className="md:hidden">{pins.phone}</span>
                <span className="max-md:hidden">{pins.wide}</span>
              </span>
            </span>
          </span>
          <span className="flex flex-wrap items-center gap-x-2 text-base text-mute sm:gap-x-4">
            {text.sources}
            {[ciRuns.trampo, ciRuns.lancaqi].map((run) => (
              <a key={run.name} href={run.url} className="text-link tap">
                {fill(text.ci, { name: run.name })}
              </a>
            ))}
          </span>
        </li>
      </ul>

      <p className="hidden border-t border-ink/12 py-3 text-base text-mute pointer-fine:block">
        <kbd className="tag mr-2 min-h-7 px-2">Ctrl+K</kbd> {text.keys}
      </p>
    </aside>
  );
}

function Figure({ children }: { children: React.ReactNode }) {
  return <span className="w-[5.75rem] shrink-0 font-mono text-[1.5rem] leading-none font-bold tracking-tight tabular-nums">{children}</span>;
}
