import Link from "next/link";
import type { CSSProperties } from "react";
import { Icon } from "@/components/icon";
import { Sheen } from "@/components/sheen";
import { SceneStill } from "@/components/system/scene-still";
import type { Dictionary } from "@/content/dictionary";
import { totalTests } from "@/content/suites";
import { HeroMeter } from "./hero-meter";
import { ProfileCard } from "./profile-card";
import { SensorSwitch } from "./sensor-switch";

/** Cada palavra sobe de trás da própria linha. O texto continua inteiro no HTML, com os espaços no lugar. */
function Words({ children, from }: { children: string; from: number }) {
  return children.split(" ").map((word, index) => (
    <span key={word + index}>
      {index > 0 && " "}
      <span className="word" style={{ "--ordem": from + index } as CSSProperties}>
        <span>{word}</span>
      </span>
    </span>
  ));
}

/**
 * Nome, uma linha de posicionamento e a frase de apoio sobre o relevo, que é o fundo vivo da página. No computador a
 * abertura fica presa por mais meia tela, enquanto a câmera dá a volta no cume e as palavras se afastam. Cada peça está
 * em um plano: o cartão é o mais perto, depois vêm o nome, o posicionamento e a frase. No celular a primeira tela é um
 * quadro só: o título em cima, o relevo no meio e os botões ao alcance do polegar.
 */
export function Hero({ t }: { t: Dictionary }) {
  const { profile, ui } = t;
  const name = profile.name.split(" ").length;
  return (
    <section data-stop="inicio" data-scene="opening" className="hero" aria-labelledby="abertura">
      <SceneStill scene="opening" eager />
      <div className="hero-frame">
        <div className="hero-grid shell grid-12">
          <div className="hero-copy col-span-12 lg:col-span-7 xl:col-span-8">
            <h1 id="abertura" data-quiet="0.8" data-depth="0.3" className="w-fit">
              <span data-plane="16" className="hero-name block">
                <Words from={0}>{profile.name}</Words>
                <span className="sr-only"> — </span>
              </span>
              <span data-plane="10" className="hero-role mt-2 block text-soft lg:mt-3">
                <Words from={name}>{profile.role}</Words>
              </span>
            </h1>
            <div data-depth="0.16">
              <p data-plane="6" data-quiet="0.9" className="hero-lead lead max-w-[36rem] text-ink lg:mt-6">
                {profile.headline}
              </p>
              <div data-plane="12" className="hero-actions mt-6 flex gap-2.5 lg:mt-9 lg:gap-4">
                <Link data-magnet="" href="#projetos" className="cta whitespace-nowrap max-sm:flex-auto max-sm:justify-center max-lg:gap-2 max-lg:px-3 max-lg:text-[1.0625rem] max-[22rem]:gap-1 max-[22rem]:px-2 max-[22rem]:text-base">
                  {ui.hero.projects} <Icon name="arrow" className="nudge size-5" />
                </Link>
                <Link data-magnet="" href="#contato" className="quiet-button bg-obsidian-950/70 whitespace-nowrap max-sm:flex-auto max-sm:justify-center max-lg:px-3 max-lg:text-[1.0625rem] max-[22rem]:px-2 max-[22rem]:text-base">
                  {ui.hero.contact}
                </Link>
              </div>
            </div>
          </div>
          {/* Um pouco acima da linha do título: o cume do relevo acende ao lado do cartão, e não atrás dele. */}
          <div data-depth="0.42" className="hero-card col-span-12 pt-4 lg:col-span-5 lg:-mt-4 lg:pt-0 xl:col-span-4">
            <div className="lifted">
              <span aria-hidden="true" data-plane="9" className="shade" />
              <div data-plane="26" data-float="5">
                <div data-tilt="7" data-lean="4" className="tilt">
                  <ProfileCard t={t} />
                  <Sheen />
                </div>
              </div>
            </div>
          </div>
        </div>
        <HeroMeter text={ui.hero} total={totalTests} locale={t.locale} />
        <SensorSwitch text={ui.hero.sensor} />
      </div>
    </section>
  );
}
