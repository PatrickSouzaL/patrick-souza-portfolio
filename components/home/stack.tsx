import { Eyebrow } from "@/components/eyebrow";
import { StackIsland } from "@/components/islands";
import type { Dictionary } from "@/content/dictionary";

export function Stack({ t }: { t: Dictionary }) {
  return (
    <section id="stack" className="section band" aria-labelledby="stack-titulo">
      <div className="shell">
        <Eyebrow t={t} id="stack" />
        <div data-ambient="servidor" className="glow stack-layout mt-4">
          <div data-reveal="" className="stack-head">
            <h2 id="stack-titulo" className="display-2">
              {t.ui.stack.title}
            </h2>
            <p className="lead mt-2 text-soft max-lg:mb-5">{t.stackIntro}</p>
          </div>
          <StackIsland stack={t.stack} text={t.ui.stack} />
        </div>
      </div>
    </section>
  );
}
