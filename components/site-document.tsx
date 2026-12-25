import type { ReactNode } from "react";
import type { Dictionary } from "@/content/dictionary";
import { fonts } from "@/lib/fonts";
import { LANGUAGE_KEY, languageTags } from "@/lib/locale";
import { AmbientScenes } from "./ambient-scenes";
import { RevealObserver } from "./reveal-observer";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";
import "@/app/globals.css";

/**
 * Quem já escolheu o inglês e abre um endereço em português segue para a versão em inglês dele. Só a escolha da pessoa
 * conta, nunca o idioma do navegador nem o país. Voltar, recarregar e vir de outra página do site não redirecionam.
 */
const followChoice = `try{if(localStorage.getItem("${LANGUAGE_KEY}")==="en"&&performance.getEntriesByType("navigation")[0].type==="navigate"&&!document.referrer.startsWith(location.origin+"/"))location.replace("/en"+location.pathname.replace(/\\/$/,"")+location.search+location.hash)}catch{}`;

interface SiteDocumentProps {
  t: Dictionary;
  /** Para onde o seletor de idioma leva quando o endereço aberto não existe. */
  path?: string;
  children: ReactNode;
}

/** O HTML em volta de toda página: idioma, letra, cabeçalho, rodapé e quem cuida do movimento. */
export function SiteDocument({ t, path, children }: SiteDocumentProps) {
  return (
    <html lang={languageTags[t.locale]} className={fonts} data-scroll-behavior="smooth">
      <head>{t.locale === "pt" && !path && <script>{followChoice}</script>}</head>
      <body>
        <a
          href="#conteudo"
          className="sr-only z-50 bg-phosphor px-4 py-3 font-semibold text-obsidian-950 focus:not-sr-only focus:absolute focus:top-4 focus:left-4"
        >
          {t.ui.skip}
        </a>
        <SiteHeader t={t} path={path} />
        {children}
        <SiteFooter t={t} />
        <RevealObserver />
        <AmbientScenes />
      </body>
    </html>
  );
}
