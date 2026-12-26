import Link from "next/link";
import { CodeBlock } from "@/components/code-block";
import { Icon } from "@/components/icon";
import { SceneStill } from "@/components/system/scene-still";
import type { Dictionary } from "@/content/dictionary";
import { localPath } from "@/lib/locale";

export function LabPage({ t }: { t: Dictionary }) {
  const { page, snippets, result } = t.lab;
  const text = t.ui.lab;
  return (
    <main id="conteudo" data-stop="lab" data-scene="opening" className="relative isolate">
      <SceneStill scene="opening" eager />
      <header className="shell grid-12 gap-y-8 pt-28 pb-8 md:pt-40 lg:pt-44 lg:pb-16">
        <div data-quiet="" className="over-still col-span-12 lg:col-span-7">
          <h1 data-plane="12" className="display-1">
            {text.title}
          </h1>
          <p className="lead mt-6">{page.lead}</p>
          <p className="prose-line mt-4 text-soft">{page.scope}</p>
        </div>
        <nav data-quiet="" data-plane="7" aria-label={text.index} className="over-still col-span-12 lg:col-span-5">
          <ol>
            {snippets.map((item) => (
              <li key={item.slug} className="border-t border-ink/12 first:border-t-0">
                <a href={`#${item.slug}`} className="row-light flex items-center justify-between gap-6 py-3.5">
                  {item.title}
                  <Icon name="arrow" className="size-5 rotate-90 text-mute" />
                </a>
              </li>
            ))}
          </ol>
        </nav>
      </header>

      {snippets.map((item) => (
        <section key={item.slug} id={item.slug} className="section" aria-labelledby={`${item.slug}-titulo`}>
          <div className="shell grid-12 items-start gap-y-8">
            <div data-reveal="" data-quiet="" className="over-still col-span-12 lg:sticky lg:top-28 lg:col-span-4">
              <h2 id={`${item.slug}-titulo`} className="text-[clamp(1.375rem,1.8vw,1.75rem)] leading-tight font-semibold tracking-tight text-balance">
                {item.title}
              </h2>
              <p className="mt-5">{item.problem}</p>
              <p className="mt-4 text-soft">{item.insight}</p>
              <p className="mt-6 flex flex-wrap gap-2">
                <span className="tag">{item.impact}</span>
                <span className="tag">{item.runtime}</span>
              </p>
            </div>
            <div data-reveal="" className="col-span-12 min-w-0 lg:col-span-8">
              <CodeBlock t={t} file={item.file} title={item.title} />
            </div>
          </div>
        </section>
      ))}

      <section className="shell grid-12 gap-y-8 pt-12 pb-24 lg:pt-16 lg:pb-32" aria-labelledby="completa">
        <div data-reveal="" data-quiet="" className="col-span-12 lg:col-span-7">
          <h2 id="completa" className="display-2">
            {page.closing.title}
          </h2>
          <p className="prose-line mt-5">{page.closing.text}</p>
          <Link data-magnet="" href={localPath(t.locale, "/cases/analise-de-disco")} className="cta mt-8">
            {text.tool} <Icon name="arrow" className="nudge size-5" />
          </Link>
        </div>
        <figure data-reveal="" className="col-span-12 min-w-0">
          <pre tabIndex={0} role="region" aria-label={text.result} className="panel overflow-x-auto px-5 py-5 text-code">
            {result}
          </pre>
          <figcaption data-quiet="" className="mt-3 text-note text-mute">{page.closing.resultNote}</figcaption>
        </figure>
      </section>
    </main>
  );
}
