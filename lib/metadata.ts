import type { Metadata, Viewport } from "next";
import type { Dictionary } from "@/content/dictionary";
import { languageTags, type Locale, localPath } from "./locale";
import { siteUrl } from "./site-url";

const openGraphLocales: Record<Locale, string> = { pt: "pt_BR", en: "en_US" };

export const viewport: Viewport = { themeColor: "#060807", colorScheme: "dark" };

/** O endereço da mesma página em cada idioma. Sem idioma definido, vale o português, que é a porta de entrada. */
export const alternatesOf = (path: string) => ({
  [languageTags.pt]: localPath("pt", path),
  [languageTags.en]: localPath("en", path),
  "x-default": localPath("pt", path),
});

/** O que vale para todas as páginas de um idioma. */
export function siteMetadata({ profile }: Dictionary): Metadata {
  return {
    metadataBase: siteUrl,
    title: { default: `${profile.name}: ${profile.role}`, template: `%s | ${profile.name}` },
    authors: [{ name: profile.name }],
    creator: profile.name,
    twitter: { card: "summary_large_image" },
  };
}

/** Título, descrição, endereço oficial, versão no outro idioma e cartão de compartilhamento de uma página. */
export function pageMetadata({ locale, profile }: Dictionary, path: string, page?: { title: string; description: string }): Metadata {
  const description = page?.description ?? profile.description;
  return {
    ...(page && { title: page.title }),
    description,
    alternates: { canonical: localPath(locale, path), languages: alternatesOf(path) },
    openGraph: {
      type: "website",
      locale: openGraphLocales[locale],
      alternateLocale: Object.values(openGraphLocales).filter((item) => item !== openGraphLocales[locale]),
      siteName: profile.name,
      title: page?.title ?? `${profile.name}: ${profile.role}`,
      description,
      url: localPath(locale, path),
      images: [{ url: profile.card.src, width: profile.card.width, height: profile.card.height, alt: profile.card.alt }],
    },
  };
}
