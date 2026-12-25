"use client";

import { usePathname } from "next/navigation";
import type { MouseEvent } from "react";
import { LANGUAGE_KEY, languageTags, type Locale, locales, localPath, neutralPath } from "@/lib/locale";

const names: Record<Locale, string> = { pt: "Português", en: "English" };
/** Altura da linha de leitura, em fração da tela: a seção que passa por ela é a que a pessoa está lendo. */
const READING_LINE = 0.4;

/** A âncora da seção que está sendo lida, igual nos dois idiomas. Na abertura não há: a outra página começa do topo. */
function sectionInView() {
  const sections = [...document.querySelectorAll<HTMLElement>("main section:is([id], [aria-labelledby]):not(.hero)")];
  const current = sections.findLast((section) => section.getBoundingClientRect().top <= innerHeight * READING_LINE);
  return current?.id || current?.getAttribute("aria-labelledby") || "";
}

/** Português ou inglês, sempre à vista no cabeçalho. Sem script continua sendo um link para a mesma página no outro idioma. */
export function LanguageToggle({ locale, label, path }: { locale: Locale; label: string; path?: string }) {
  const here = neutralPath(usePathname());

  function choose(event: MouseEvent<HTMLAnchorElement>, choice: Locale) {
    event.currentTarget.hash = sectionInView();
    try {
      localStorage.setItem(LANGUAGE_KEY, choice);
    } catch {
      // Sem armazenamento, a troca vale só para esta visita.
    }
  }

  return (
    <nav aria-label={label} className="language">
      {locales.map((item) => {
        const name = (
          <>
            {item.toUpperCase()}
            <span className="sr-only"> {names[item]}</span>
          </>
        );
        return item === locale ? (
          <span key={item} aria-current="true">
            {name}
          </span>
        ) : (
          <a key={item} href={localPath(item, path ?? here)} hrefLang={languageTags[item]} lang={languageTags[item]} onClick={(event) => choose(event, item)}>
            {name}
          </a>
        );
      })}
    </nav>
  );
}
