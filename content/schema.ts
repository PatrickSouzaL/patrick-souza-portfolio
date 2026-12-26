/**
 * Contrato do conteúdo do portfólio. Só tipos: nenhum dado e nenhuma dependência.
 * Os arquivos de `content/` usam `satisfies` contra estes tipos.
 */

/** Data ISO, `AAAA-MM-DD`. */
export type IsoDate = `${number}-${number}-${number}`;
/** Mês ISO, `AAAA-MM`. */
export type IsoMonth = `${number}-${number}`;
export type HttpsUrl = `https://${string}`;
export type PublicAsset = `/assets/${string}.${"webp" | "png" | "svg"}`;

export interface Picture {
  src: PublicAsset;
  alt: string;
  width: number;
  height: number;
}

/** Todo número exibido no site carrega a origem e o dia em que foi conferido. */
export interface Evidence {
  value: string;
  label: string;
  source: HttpsUrl;
  verifiedAt: IsoDate;
}

/** Título curto com frases curtas: o formato que se lê de relance. */
export interface Topic {
  title: string;
  items: readonly string[];
}

export interface Profile {
  name: string;
  role: string;
  employer: string;
  location: string;
  /** Completa o nome no título da abertura. */
  headline: string;
  /** Duas frases curtas: onde atuo e o que construo. */
  intro: readonly [string, string];
  /** Para buscador e cartão de compartilhamento. */
  description: string;
  /** `depth` é o mapa de profundidade da foto: claro é perto, escuro é longe. Sem ele a foto só não ganha volume. */
  portrait: Picture & { depth?: PublicAsset };
  /** Imagem do cartão de compartilhamento. Quem a gera é `npm run poster`, a partir da abertura do site. */
  card: Picture;
  about: string;
  /** Ficha ao lado da linha do tempo. */
  facts: ReadonlyArray<{ label: string; value: string }>;
  /** Fechamento da home: quem sou e o que busco. */
  closing: { title: string; lines: readonly [string, string] };
}

export interface Contact {
  email: string;
  github: HttpsUrl;
  linkedin: HttpsUrl;
  /** Só a forma embaralhada. O número em texto puro é barrado por `npm run higiene`. */
  phone: { payload: string };
}

/** Um marco da trajetória. A página ordena por `start`, do mais novo para o mais antigo. */
export interface Milestone {
  kind: "trabalho" | "formacao" | "certificacao";
  title: string;
  place: string;
  start: IsoMonth;
  /** Ausente quando o marco é uma data só. */
  end?: IsoMonth | "atual";
  detail?: string;
}

export type Certification =
  | {
      kind: "verificada";
      name: string;
      issuer: string;
      issuedAt: IsoDate;
      expiresAt: IsoDate;
      verifyUrl: HttpsUrl;
      badge: Picture;
      summary: string;
      studied: readonly string[];
      /** Onde a teoria encontrou a prática, sem vender estudo como produção. */
      applied: { title: string; text: string };
    }
  | { kind: "declarada"; name: string; issuer: string };

export interface Decision {
  title: string;
  reason: string;
  tradeoff: string;
}

export interface CaseStudy {
  slug: string;
  name: string;
  /** Uma linha para listas. */
  tagline: string;
  /** O que é, para quem nunca ouviu falar. */
  definition: string;
  /** Situação real do projeto. Evita vender rascunho como lançamento. */
  status: string;
  /** Resumo da home, em tópicos. */
  topics: readonly Topic[];
  problem: readonly string[];
  approach: readonly string[];
  decisions: readonly Decision[];
  stack: ReadonlyArray<{ layer: string; items: readonly string[] }>;
  evidence: readonly Evidence[];
  /** Obrigatório: ao menos um limite conhecido por case. */
  limits: readonly [string, ...string[]];
  figure: "gate" | "forge" | "report";
  shot?: Picture & { caption: string };
  links: { repo: HttpsUrl; live?: { href: HttpsUrl; label: string } };
}

/** Uma suíte de testes. Cada teste é um pino no relevo da abertura. */
export interface Suite {
  id: string;
  project: "trampo" | "lancaqi";
  name: string;
  count: number;
}

export interface LabSnippet {
  slug: string;
  title: string;
  problem: string;
  insight: string;
  /** Arquivo em `content/lab/`; o realce acontece no build. */
  file: `${string}.ps1`;
  runtime: "PowerShell 5.1 e 7" | "PowerShell 5.1 and 7";
  impact: "Só leitura" | "Altera, com -WhatIf" | "Read-only" | "Makes changes, with -WhatIf";
}

export type StackLevel = "producao" | "aprofundando";

export interface StackItem {
  /** Nome estável, para ligar um item ao outro sem depender do texto. */
  id: string;
  name: string;
  /** Como aparece em um rótulo do grafo. */
  short: string;
  /** Um item pode estar nos dois: já roda em algo e segue em estudo. */
  levels: readonly [StackLevel, ...StackLevel[]];
  /** Para que uso hoje, ou o que estudo. Sem isto, o item não entra. */
  use: string;
  /** O que estou construindo com isso. */
  goal: string;
}

/** Lista fechada do mini-terminal. Comando novo exige mudar este tipo. */
export type CommandId = "help" | "whoami" | "cases" | "certs" | "lab" | "stack" | "contact" | "clear";
