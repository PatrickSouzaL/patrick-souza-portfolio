import type { IsoDate, IsoMonth } from "@/content/schema";
import type { Locale } from "./locale";

const MONTHS: Record<Locale, readonly string[]> = {
  pt: ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"],
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
};
const NOW: Record<Locale, string> = { pt: "hoje", en: "present" };
/** Separador de milhar e de decimal. */
const MARKS: Record<Locale, readonly [string, string]> = { pt: [".", ","], en: [",", "."] };

/**
 * Número no formato do idioma, feito à mão: a primeira chamada de `Intl` carrega os dados de idioma e, em celular
 * modesto, segura a rolagem por mais de 100ms. Um teste confere que o resultado é o mesmo.
 */
function decimal(value: number, places: number, locale: Locale) {
  const [thousand, point] = MARKS[locale];
  const [whole = "", fraction] = value.toFixed(places).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+$)/g, thousand);
  return fraction ? `${grouped}${point}${fraction}` : grouped;
}

const monthName = (iso: string, locale: Locale) => MONTHS[locale][Number(iso.split("-")[1]) - 1];

export const formatCount = (value: number, locale: Locale) => decimal(value, 0, locale);

export const formatGb = (value: number, locale: Locale) => `${decimal(value, 2, locale)} GB`;

export const formatPercent = (share: number) => `${Math.round(share * 100)}%`;

/** 24/12/2026 em português; Dec 24, 2026 em inglês. */
export function formatDate(iso: IsoDate, locale: Locale) {
  const [year, , day] = iso.split("-");
  return locale === "pt" ? iso.split("-").reverse().join("/") : `${monthName(iso, locale)} ${Number(day)}, ${year}`;
}

/** Dia e mês: 24/12, ou Dec 24. */
export const formatDay = (iso: IsoDate, locale: Locale) => (locale === "pt" ? formatDate(iso, "pt").slice(0, 5) : formatDate(iso, "en").split(",")[0]!);

export const formatMonth = (iso: IsoMonth | "atual", locale: Locale) =>
  iso === "atual" ? NOW[locale] : `${monthName(iso, locale)} ${iso.split("-")[0]}`;

/** Valor em reais. Em português há um espaço que não quebra linha: o cifrão nunca se separa do valor. */
export const formatCents = (cents: number, locale: Locale) => `R$${locale === "pt" ? "\u00a0" : ""}${decimal(cents / 100, 2, locale)}`;
