import { Eyebrow } from "@/components/eyebrow";
import { ContactIsland } from "@/components/islands";
import { ReliefPoster } from "@/components/relief/poster";
import { Relief } from "@/components/relief/relief";
import type { Dictionary } from "@/content/dictionary";

/** O fim ecoa o começo: o mesmo campo de pinos, agora chegando com a rolagem. */
export function Contact({ t }: { t: Dictionary }) {
  const { closing } = t.profile;
  return (
    <section id="contato" data-ambient="servidor" className="section contact" aria-labelledby="contato-titulo">
      <Relief arc="chega">
        <ReliefPoster lazy />
      </Relief>
      <div className="shell">
        <Eyebrow t={t} id="contato" />
        <div className="grid-12 mt-5 gap-y-6 lg:mt-6">
          <div className="col-span-12 max-lg:text-center lg:col-span-7">
            <h2 id="contato-titulo" className="display-2 lg:text-[clamp(2.75rem,4.6vw,4rem)]">
              <span data-reveal="" className="rising-line">
                <span>{closing.title}</span>
              </span>
            </h2>
            <div className="lead mt-3 max-w-[44rem] space-y-2 max-lg:mx-auto max-lg:text-balance lg:mt-5 lg:text-pretty">
              {closing.lines.map((line) => (
                <p key={line} data-reveal="" className="rising-line">
                  <span>{line}</span>
                </p>
              ))}
            </div>
          </div>
          <div data-reveal="" className="col-span-12 lg:col-span-5 xl:col-span-4 xl:col-start-9">
            <ContactIsland text={t.ui.contact} copy={t.ui.copy} />
          </div>
        </div>
      </div>
    </section>
  );
}
