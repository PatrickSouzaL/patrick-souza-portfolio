import type { Outcome } from "@/content/trampo-demo";
import { fill } from "./fill.ts";

/*
 * A conta de nota do Trampo.app, portada do código público (`scoring-engine.ts` e `report-composer.ts`, commit 48df920,
 * 2026-12-24) para a prévia recalcular no navegador. Só o que os critérios da tela alcançam. Um teste confere que, com
 * os critérios de partida, ela dá os mesmos pontos e o mesmo resumo que o produto deu.
 */

/** As linhas da nota, na ordem do produto: em empate, é ela que decide. */
export const dimensions = ["stack", "modelo", "senioridade", "contrato", "salario", "localizacao", "idiomas", "beneficios", "sinais"] as const;
export type Dimension = (typeof dimensions)[number];

export type Band = "altamente" | "recomendado" | "neutro" | "baixo" | "foge";

/** A régua de um critério: 0 ignora, de 1 a 5 é o peso, 6 é obrigatório e 7, eliminatório. */
export const IGNORED = 0;
export const REQUIRED = 6;
export const FATAL = 7;

export interface Setting {
  /** Quais opções a pessoa aceita ou procura, na ordem da tela. */
  accepts: readonly boolean[];
  level: number;
}

/** Os critérios na ordem da tela. Idiomas e benefícios valem peso 2 e não aparecem nela. */
export interface Settings {
  model: Setting;
  seniority: Setting;
  must: Setting;
  nice: Setting;
  contract: Setting;
  city: Setting;
  salary: Setting;
}
export type CriterionId = keyof Settings;

/** O que a vaga diz. As listas são índices das opções da tela, e `null` é o que ela não informa. */
export interface Facts {
  model: readonly number[] | null;
  seniority: readonly number[] | null;
  must: readonly number[] | null;
  nice: readonly number[] | null;
  contract: readonly number[] | null;
  city: boolean | null;
  salary: boolean | null;
  language: boolean | null;
  benefits: boolean | null;
  /** Salário omitido: só alerta, não tira ponto. */
  flagged: boolean;
}

export interface Line {
  dimension: Dimension;
  outcome: Outcome;
  points: number;
  /** Eliminou a vaga. */
  fatal: boolean;
}

export interface Result {
  score: number;
  band: Band;
  fatal: boolean;
  /** Da que mais deu para a que mais tirou. */
  lines: readonly Line[];
  favor: readonly Dimension[];
  against: readonly Dimension[];
}

const REQUIRED_WEIGHT = 5;
const HIDDEN_WEIGHT = 2;
const UNKNOWN_RATIO = 0.5;
const UNKNOWN = 5;
const MISSED = 30;
const CAP = 20;
const REMOTE = 0;

interface Rating {
  outcome: Outcome;
  shares: ReadonlyArray<{ weight: number; ratio: number }>;
  penalty: number;
  fatal: boolean;
  /** Pesa contra a nota mesmo sem eliminar. */
  severe: boolean;
}

const SKIPPED: Rating = { outcome: "Ignorado", shares: [], penalty: 0, fatal: false, severe: false };

const outcomeOf = (ratio: number): Outcome => (ratio >= 1 ? "Atende" : ratio <= 0 ? "Não atende" : "Atende em parte");

function rate(level: number, ratio: number | null): Rating {
  if (level === IGNORED) return SKIPPED;
  const strict = level >= REQUIRED;
  const outcome = ratio === null ? "Não informado" : outcomeOf(ratio);
  let penalty = 0;
  if (strict && ratio === null) penalty = UNKNOWN;
  else if (strict) penalty = Math.round(MISSED * (1 - ratio!));
  return {
    outcome,
    shares: [{ weight: strict ? REQUIRED_WEIGHT : level, ratio: ratio ?? UNKNOWN_RATIO }],
    penalty,
    fatal: level === FATAL && outcome === "Não atende",
    severe: strict && outcome === "Não atende",
  };
}

/** Do que a vaga oferece, quanto a pessoa aceita. */
const accepted = (values: readonly number[] | null, accepts: readonly boolean[]) =>
  values?.length ? values.filter((value) => accepts[value]).length / values.length : null;

/** Do que a pessoa procura, quanto a vaga tem. */
function covered(values: readonly number[] | null, accepts: readonly boolean[]) {
  const wanted = accepts.flatMap((on, index) => (on ? [index] : []));
  return values && wanted.length > 0 ? wanted.filter((index) => values.includes(index)).length / wanted.length : null;
}

function rateStack(facts: Facts, must: Setting, nice: Setting) {
  const wantsMust = must.accepts.some(Boolean);
  const wantsNice = nice.level > IGNORED && nice.accepts.some(Boolean);
  if (!wantsMust && !wantsNice) return { rating: SKIPPED, ratio: null };
  const mustRatio = wantsMust ? covered(facts.must, must.accepts) : null;
  const niceRatio = wantsNice ? covered(facts.nice, nice.accepts) : null;
  const base = wantsMust ? rate(REQUIRED, mustRatio) : rate(nice.level, niceRatio);
  const shares = wantsMust && wantsNice ? [...base.shares, { weight: nice.level, ratio: niceRatio ?? UNKNOWN_RATIO }] : base.shares;
  return { rating: { ...base, shares }, ratio: mustRatio ?? niceRatio };
}

/** Um degrau acima do aceito é parcial, e a stack compensa. Tudo abaixo do aceito pesa como não atender. */
function rateSeniority(values: readonly number[] | null, { accepts, level }: Setting, stackRatio: number | null): Rating {
  const base = rate(level, accepted(values, accepts));
  if (base.outcome !== "Não atende" || !values) return base;
  const lowest = accepts.indexOf(true);
  const highest = accepts.lastIndexOf(true);
  if (lowest < 0) return base;
  if (values.every((value) => value < lowest)) return { ...base, penalty: MISSED, severe: true };
  if (!values.includes(highest + 1)) return base;
  return stackRatio !== null && stackRatio > 0.8 ? { ...rate(level, 0.8), penalty: 0 } : rate(level, 0.5);
}

function rateCity(facts: Facts, level: number) {
  const { model, city } = facts;
  if (model?.length === 1 && model[0] === REMOTE) return SKIPPED;
  if (city === null) return rate(level, null);
  return rate(level, city ? 1 : model?.includes(REMOTE) ? 0.5 : 0);
}

const yes = (value: boolean | null) => (value === null ? null : Number(value));

/** Inteiros pelo maior resto: a soma das linhas é a nota, sem sobra de arredondamento. */
function apportion(values: readonly number[]) {
  const floors = values.map(Math.floor);
  const total = (list: readonly number[]) => list.reduce((sum, value) => sum + value, 0);
  const missing = Math.round(total(values)) - total(floors);
  const order = values.map((value, index) => ({ index, rest: value - floors[index]! })).sort((a, b) => b.rest - a.rest || a.index - b.index);
  for (const { index } of order.slice(0, missing)) floors[index]! += 1;
  return floors;
}

const bandOf = (score: number): Band => (score >= 90 ? "altamente" : score >= 75 ? "recomendado" : score >= 50 ? "neutro" : score >= 21 ? "baixo" : "foge");

export function rateJob(facts: Facts, settings: Settings): Result {
  const { rating: stack, ratio } = rateStack(facts, settings.must, settings.nice);
  const ratings: Record<Dimension, Rating> = {
    stack,
    modelo: rate(settings.model.level, accepted(facts.model, settings.model.accepts)),
    senioridade: rateSeniority(facts.seniority, settings.seniority, ratio),
    contrato: rate(settings.contract.level, accepted(facts.contract, settings.contract.accepts)),
    salario: rate(settings.salary.level, yes(facts.salary)),
    localizacao: rateCity(facts, settings.city.level),
    idiomas: rate(HIDDEN_WEIGHT, yes(facts.language)),
    beneficios: rate(HIDDEN_WEIGHT, yes(facts.benefits)),
    sinais: { ...SKIPPED, outcome: facts.flagged ? "Atende em parte" : "Não informado" },
  };
  const weight = dimensions.flatMap((dimension) => ratings[dimension].shares).reduce((sum, share) => sum + share.weight, 0);
  const shares = apportion(dimensions.map((dimension) => (100 * ratings[dimension].shares.reduce((sum, share) => sum + share.weight * share.ratio, 0)) / weight));
  const lines = dimensions.map((dimension, index): Line => {
    const { outcome, penalty, fatal } = ratings[dimension];
    return { dimension, outcome, points: shares[index]! - penalty, fatal };
  });

  const fatal = lines.some((line) => line.fatal);
  const total = Math.min(Math.max(lines.reduce((sum, line) => sum + line.points, 0), 0), 100);
  const score = fatal ? Math.min(total, CAP) : total;
  const best = [...lines].sort((a, b) => b.points - a.points);
  const worst = [...lines].sort((a, b) => a.points - b.points);
  const names = (list: readonly Line[]) => list.map((line) => line.dimension);
  const weak = worst.filter((line) => line.outcome === "Não atende" || line.outcome === "Atende em parte");
  const severe = worst.filter((line) => ratings[line.dimension].severe && !line.fatal);
  return {
    score,
    band: bandOf(score),
    fatal,
    lines: best,
    favor: names(best.filter((line) => line.outcome === "Atende" && line.points > 0)).slice(0, 2),
    against: fatal
      ? names(lines.filter((line) => line.fatal)).slice(0, 3)
      : [...new Set<Dimension>([...names(severe), ...(facts.flagged ? (["sinais"] as const) : []), ...names(weak)])].slice(0, 2),
  };
}

/** Os critérios com que as três vagas foram medidas. */
export const startingSettings: Settings = {
  model: { accepts: [true, true, false], level: FATAL },
  seniority: { accepts: [false, true, true], level: REQUIRED },
  must: { accepts: [true, true], level: REQUIRED },
  nice: { accepts: [true, true, true], level: 3 },
  contract: { accepts: [true, false], level: 3 },
  city: { accepts: [true], level: 3 },
  salary: { accepts: [], level: 4 },
};

/** Tecnologia obrigatória não tem régua, e a desejável só vai até o peso 5. */
export const ruler: Record<CriterionId, number> = { model: FATAL, seniority: FATAL, must: 0, nice: 5, contract: FATAL, city: FATAL, salary: FATAL };

/** O trecho da nota que cada linha ocupa, de 0 a 100. Quem tira pontos aparece sobre o pedaço que tirou. */
export function segments(lines: readonly Line[]) {
  let sum = 0;
  return lines.map(({ dimension, points }) => {
    const from = Math.max(Math.min(sum, sum + points), 0);
    sum += points;
    return { dimension, from, size: Math.abs(points), loss: points < 0 };
  });
}

/** As frases do relatório do produto, em um idioma. */
export interface Phrases {
  verdicts: Record<Band, string>;
  fatal: string;
  score: string;
  favor: string;
  against: string;
  eliminated: string;
  /** O resumo chama de outro jeito a linha das tecnologias. */
  stack: string;
}

/** O resumo da vaga, montado como o produto monta. */
export function summarize(names: Record<Dimension, string>, phrases: Phrases, { band, fatal, score, favor, against }: Result) {
  const list = (items: readonly Dimension[]) => items.map((item) => (item === "stack" ? phrases.stack : names[item])).join(", ");
  const parts = [fatal ? phrases.fatal : phrases.verdicts[band], fill(phrases.score, { score })];
  if (!fatal && favor.length > 0) parts.push(fill(phrases.favor, { names: list(favor) }));
  if (against.length > 0) parts.push(fill(fatal ? phrases.eliminated : phrases.against, { names: list(against) }));
  return parts.join(" ");
}
