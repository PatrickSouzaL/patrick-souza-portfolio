import type { Locale } from "../lib/locale";
import type { Band, CriterionId, Dimension, Phrases } from "../lib/scoring";
import type { awsFailover } from "./certifications";
import type { Folder, Status } from "./disk-report";
import type { CaseStudy, Certification, IsoDate, LabSnippet, Milestone, Profile, StackItem, StackLevel, Topic } from "./schema";
import type { SectionId } from "./sections";
import type { StackId } from "./stack";
import type { DemoJob, Outcome } from "./trampo-demo";
import type { ui } from "./ui";

/**
 * Tudo o que o site sabe dizer em um idioma. As páginas recebem o dicionário inteiro no servidor, e cada ilha recebe
 * só a parte dela: o código que vai para o navegador não carrega nenhum dos dois idiomas. Só tipos neste arquivo.
 */

/** O formato de um texto, sem o texto: a tradução precisa ter as mesmas chaves e a mesma quantidade de itens. */
export type Shape<T> = T extends string ? string : T extends object ? { readonly [K in keyof T]: Shape<T[K]> } : T;

export type Ui = Shape<typeof ui>;

export type Project = CaseStudy & { slug: SectionId };

export interface PromptGate {
  title: string;
  text: string;
  source: string;
  sample: { total: number; refused: number };
  full: { total: number; real: number; limit: number; refusedAt: readonly number[] };
  seniority: { before: string; after: string };
}

export interface ApprovalQueue {
  title: string;
  approve: string;
  restart: string;
  stamp: string;
  empty: string;
  zoom: string;
  rule: string;
  items: ReadonlyArray<{ who: string; kind: string; cents: number; date: IsoDate }>;
}

export type Failover = Shape<typeof awsFailover>;

/** Uma tentativa contra as regras: o que viaja escrito, quem barra e o que ela responde. `chip` nulo é o valor digitado. */
export interface Attack {
  chip: string | null;
  label: string;
  stop: number;
  answer: string;
}

export interface FlowStep {
  layer: string;
  role: string;
  detail: string;
  rule: string;
}

export interface Criterion {
  id: CriterionId;
  name: string;
  /** A linha da nota que este critério alimenta. */
  dimension: Dimension;
  options: readonly string[];
}

export interface DemoData {
  steps: ReadonlyArray<{ title: string; text: string }>;
  parts: readonly string[];
  replay: { label: string; note: string };
  dimensions: Record<Dimension, string>;
  /** A régua de um critério, de "ignorar" a "eliminatório". */
  weights: readonly string[];
  criteria: readonly Criterion[];
  salary: { name: string; masked: string; note: string };
  report: Phrases & { labels: Record<Band, string> };
  /** Como cada resultado se escreve no idioma. A chave é fixa. */
  outcomes: Record<Outcome, string>;
  jobs: readonly [DemoJob, ...DemoJob[]];
  note: string;
}

interface Reading {
  label: string;
  value: string;
  /** Só onde o valor é parte de um todo: é o que vira medidor. */
  share?: number;
  /** A leitura que oscila enquanto o relatório está em cena. */
  celsius?: number;
}

interface Device {
  name: string;
  status: Status;
  verdict: string;
  readings: readonly [Reading & { share: number }, ...Reading[]];
  source: string;
}

export interface ReportData {
  machine: { host: string; user: string; os: string; scan: string };
  disk: { totalGb: number; usedGb: number; freeGb: number; localGb: number; cloudGb: number; files: number; folders: number; cleanableGb: number };
  hardware: readonly [Device, Device];
  slots: ReadonlyArray<{ name: string; content: string | null }>;
  advice: ReadonlyArray<{ severity: string; status: Status; title: string; text: string; action: string; rule: string }>;
  folders: readonly [Folder, ...Folder[]];
  note: string;
}

export interface StackData {
  levels: Record<StackLevel, string>;
  items: ReadonlyArray<StackItem & { id: StackId }>;
  links: ReadonlyArray<readonly [StackId, StackId]>;
}

export interface Dictionary {
  locale: Locale;
  ui: Ui;
  profile: Profile;
  milestones: readonly Milestone[];
  marks: Record<SectionId, { number: string; label: string }>;
  /** Quantos testes vale cada pino do relevo, na tela larga e no celular. */
  pins: { wide: string; phone: string };
  cases: readonly [Project, Project, Project];
  gate: PromptGate;
  queue: ApprovalQueue;
  flow: readonly FlowStep[];
  attacks: readonly Attack[];
  forge: { rates: { moto: number; carro: number }; note: string };
  certifications: readonly Certification[];
  aws: { intro: string; studied: string; failover: Failover; labsNote: string; labs: readonly Topic[] };
  stackIntro: string;
  stack: StackData;
  surfaces: ReadonlyArray<{ name: string; tech: readonly string[]; text: string }>;
  demo: DemoData;
  report: ReportData;
  lab: {
    page: { description: string; lead: string; scope: string; closing: { title: string; text: string; resultNote: string } };
    snippets: readonly LabSnippet[];
    tool: { file: LabSnippet["file"]; fileTitle: string; codeNote: string };
    result: string;
  };
}
