import { Eyebrow } from "@/components/eyebrow";
import { StackIsland } from "@/components/islands";
import type { Dictionary } from "@/content/dictionary";

export function Stack({ t }: { t: Dictionary }) {
  return (
    <section id="stack" data-stop="stack" data-scene="stack" className="section" aria-labelledby="stack-titulo">
      <div className="shell">
        <Eyebrow t={t} id="stack" />
        <StackIsland stack={t.stack} text={t.ui.stack}>
          <h2 id="stack-titulo" data-title="" className="cover-title graph-title">
            {t.ui.stack.title}
          </h2>
          <p data-reveal="" className="lead mt-2 text-soft max-lg:text-[1.0625rem]">
            {t.stackIntro}
          </p>
        </StackIsland>
      </div>
    </section>
  );
}
