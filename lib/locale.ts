import type { Route } from "next";

/** Os idiomas do site. O português é a porta de entrada e mora na raiz; o inglês, em `/en`, com as mesmas âncoras. */
export const locales = ["pt", "en"] as const;
export type Locale = (typeof locales)[number];

/** Etiqueta de idioma do HTML e do `hreflang`. */
export const languageTags: Record<Locale, string> = { pt: "pt-BR", en: "en" };

/**
 * Onde a escolha do visitante fica guardada, só no navegador dele. O nome mudou uma vez, de propósito: o que estava
 * guardado no antigo levava a raiz para o inglês mesmo de quem não se lembrava de ter escolhido.
 */
export const LANGUAGE_KEY = "idioma-escolhido";

/** Endereço de uma página no idioma: `/lab` vira `/en/lab`, e `/#stack` vira `/en#stack`. */
export const localPath = (locale: Locale, path: string) =>
  (locale === "pt" ? path : `/en${path.replace(/^\/(?=#|$)/, "")}`) as Route;

/** O caminho inverso: a mesma página em português, sem o prefixo. */
export const neutralPath = (path: string) => path.replace(/^\/en(?=\/|$)/, "") || "/";
