import { Eyebrow } from "@/components/eyebrow";
import { ContactIsland } from "@/components/islands";
import { SceneStill } from "@/components/system/scene-still";
import { TiltSwitch } from "@/components/system/tilt-switch";
import type { Dictionary } from "@/content/dictionary";

/** O fim ecoa o começo: o mesmo campo de pinos, agora chegando com a rolagem. */
export function Contact({ t }: { t: Dictionary }) {
  const { closing } = t.profile;
  return (
    <section id="contato" data-stop="contato" data-scene="contact" data-pass="0.55 0.45" className="section contact" aria-labelledby="contato-titulo">
      <SceneStill scene="contact" />
      <div className="shell">
        <div data-warm="" className="cover">
          <Eyebrow t={t} id="contato" />
          <div data-plane="12" data-quiet="0.96" className="mt-5 w-fit lg:mt-7">
            <h2 id="contato-titulo" data-title="" className="cover-title">
              {closing.title}
            </h2>
          </div>
          <ContactIsland lines={closing.lines} text={t.ui.contact} copy={t.ui.copy} hint={t.ui.newTab} />
        </div>
        <TiltSwitch text={t.ui.system.tilt} className="contact-tilt" />
      </div>
    </section>
  );
}
