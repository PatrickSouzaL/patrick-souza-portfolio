import type { MetadataRoute } from "next";
import { cases } from "@/content/cases";
import { locales, localPath } from "@/lib/locale";
import { alternatesOf } from "@/lib/metadata";
import { siteUrl } from "@/lib/site-url";

const absolute = (path: string) => new URL(path, siteUrl).href;

/** Toda página nos dois idiomas, cada uma apontando para a outra. */
export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/lab", ...cases.map((item) => `/cases/${item.slug}`)].flatMap((path) => {
    const languages = Object.fromEntries(Object.entries(alternatesOf(path)).map(([tag, address]) => [tag, absolute(address)]));
    return locales.map((locale) => ({ url: absolute(localPath(locale, path)), alternates: { languages } }));
  });
}
