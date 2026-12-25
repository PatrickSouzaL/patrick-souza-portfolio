import Link from "next/link";
import { Icon } from "@/components/icon";
import { ReliefPoster } from "@/components/relief/poster";
import { Relief } from "@/components/relief/relief";
import type { Dictionary } from "@/content/dictionary";
import { ProfileCard } from "./profile-card";

/**
 * Nome, uma linha de posicionamento e a frase de apoio. No celular a primeira tela é um quadro só: o título em cima,
 * o relevo atrás e os botões ao alcance do polegar. O resumo do perfil vem logo depois.
 */
export function Hero({ t }: { t: Dictionary }) {
  const { profile, ui } = t;
  return (
    <section data-ambient="servidor" className="hero relative isolate" aria-labelledby="abertura">
      <div aria-hidden="true" className="hero-scape">
        <Relief arc="sai">
          <ReliefPoster />
        </Relief>
        <div className="hero-veil" />
      </div>
      <div className="shell grid-12 lg:min-h-svh lg:content-start lg:pt-[max(8.5rem,17svh)] lg:pb-32">
        <div className="col-span-12 flex min-h-svh flex-col justify-between pt-[calc(var(--header)+1.75rem)] pb-8 md:pt-32 lg:col-span-7 lg:block lg:min-h-0 lg:p-0 xl:col-span-8">
          <h1 id="abertura">
            <span className="hero-name block">
              {profile.name}
              <span className="sr-only"> — </span>
            </span>
            <span className="hero-role mt-2 block text-soft lg:mt-3">{profile.role}</span>
          </h1>
          <div>
            <p className="lead max-w-[36rem] text-ink lg:mt-6">{profile.headline}</p>
            <div className="mt-6 flex gap-2.5 lg:mt-9 lg:gap-4">
              <Link href="#projetos" className="cta whitespace-nowrap max-lg:flex-auto max-lg:justify-center max-lg:gap-2 max-lg:px-3 max-lg:text-[1.0625rem]">
                {ui.hero.projects} <Icon name="arrow" className="nudge size-5" />
              </Link>
              <Link href="#contato" className="quiet-button bg-obsidian-950/60 whitespace-nowrap max-lg:flex-auto max-lg:justify-center max-lg:px-3 max-lg:text-[1.0625rem]">
                {ui.hero.contact}
              </Link>
            </div>
          </div>
        </div>
        {/* Um pouco acima da linha do título: o cume do relevo acende logo abaixo do cartão, e não atrás dele. */}
        <div className="col-span-12 pt-4 lg:col-span-5 lg:-mt-4 lg:pt-0 xl:col-span-4">
          <ProfileCard t={t} />
        </div>
      </div>
    </section>
  );
}
