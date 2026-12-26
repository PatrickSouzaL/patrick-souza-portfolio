import type { HttpsUrl, IsoDate, Suite } from "./schema";

/** Contagens lidas no log da última execução verde de cada CI. */
export const ciRuns = {
  trampo: {
    name: "Trampo.app",
    url: "https://github.com/PatrickSouzaL/trampo.app/actions/runs/51175730168",
    ranAt: "2026-12-22",
  },
  lancaqi: {
    name: "LançaQi",
    url: "https://github.com/PatrickSouzaL/LancaQi/actions/runs/51581176120",
    ranAt: "2026-12-24",
  },
} as const satisfies Record<Suite["project"], { name: string; url: HttpsUrl; ranAt: IsoDate }>;

export const suites = [
  { id: "api", project: "trampo", name: "API", count: 4991 },
  { id: "extension", project: "trampo", name: "Extensão", count: 2689 },
  { id: "portal", project: "trampo", name: "Portal", count: 939 },
  { id: "contracts", project: "trampo", name: "Contratos", count: 932 },
  { id: "ci-policy", project: "trampo", name: "Política do CI", count: 563 },
  { id: "db", project: "trampo", name: "Postgres real", count: 272 },
  { id: "evals", project: "trampo", name: "Avaliação da IA", count: 111 },
  { id: "e2e", project: "trampo", name: "Extensão no Edge", count: 97 },
  { id: "probe", project: "trampo", name: "Sonda", count: 30 },
  { id: "unit", project: "lancaqi", name: "Unidade", count: 67 },
  { id: "browser", project: "lancaqi", name: "Navegador", count: 60 },
  { id: "rls", project: "lancaqi", name: "Banco e RLS", count: 27 },
  { id: "http", project: "lancaqi", name: "HTTP", count: 6 },
] as const satisfies readonly Suite[];

export const totalTests = suites.reduce((sum, suite) => sum + suite.count, 0);

/** No celular o relevo tem menos pinos, e maiores: um a cada quatro testes. O texto do resumo acompanha a conta. */
export const PHONE_SHARE = 4;
export const pinNote = { wide: "Um por pino do relevo 3D.", phone: "Quatro por pino do relevo." } as const;
