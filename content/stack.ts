import type { StackItem, StackLevel } from "./schema";

export const stackLevels: Record<StackLevel, string> = {
  producao: "Em produção",
  aprofundando: "Aprofundando",
};

export const stackIntro = "O que já roda em produção e o que aprofundo agora na trilha DevOps, cada um com um objetivo prático.";

/** Ordem de leitura: primeiro o que já roda, depois o que está em estudo. */
export const stack = [
  {
    id: "powershell",
    name: "PowerShell",
    short: "PowerShell",
    levels: ["producao"],
    use: "Diagnóstico, manutenção e desligamento de contas na operação do dia a dia.",
    goal: "Todo chamado que se repete vira script testado no 5.1 e no 7, com ensaio antes de alterar.",
  },
  {
    id: "typescript",
    name: "TypeScript e Next.js",
    short: "TypeScript",
    levels: ["producao"],
    use: "Trampo.app, LançaQi e este site.",
    goal: "Entregar um produto inteiro com o mesmo contrato de dados na tela, na API e no banco.",
  },
  {
    id: "postgresql",
    name: "PostgreSQL",
    short: "PostgreSQL",
    levels: ["producao"],
    use: "Banco dos dois produtos, no Supabase, com RLS, triggers e testes por papel.",
    goal: "Deixar a regra crítica no banco, onde nenhuma tela consegue contornar.",
  },
  {
    id: "ci",
    name: "CI/CD com GitHub Actions",
    short: "CI/CD",
    levels: ["producao"],
    use: "Testes, auditoria de dependências e deploy dos dois produtos, com actions fixadas por SHA.",
    goal: "Publicar sem chave guardada e com aprovação humana, como já faz a API do Trampo.app.",
  },
  {
    id: "linux",
    name: "Linux",
    short: "Linux",
    levels: ["producao"],
    use: "Servidores VPS de projetos independentes, com Cloudflare na borda.",
    goal: "Dominar rede, permissões e serviços do sistema que vai hospedar os contêineres.",
  },
  {
    id: "cloud",
    name: "Cloud: Google Cloud, Vercel e AWS",
    short: "Cloud",
    levels: ["producao", "aprofundando"],
    use: "Em produção, a API roda no Cloud Run e os portais na Vercel. Na AWS, duas certificações e laboratórios.",
    goal: "Refazer na AWS uma arquitetura que hoje roda no Google Cloud e comparar custo e operação.",
  },
  {
    id: "docker",
    name: "Docker",
    short: "Docker",
    levels: ["producao", "aprofundando"],
    use: "A imagem da API do Trampo.app: dois estágios, base fixada por digest e usuário sem privilégio.",
    goal: "Usar a mesma imagem no computador, no CI e no cluster de estudo.",
  },
  {
    id: "terraform",
    name: "Terraform (IaC)",
    short: "Terraform",
    levels: ["aprofundando"],
    use: "Estado, módulos e plano revisado antes de aplicar.",
    goal: "Descrever em código a rede e a EC2 que hoje monto pela AWS CLI nos laboratórios.",
  },
  {
    id: "kubernetes",
    name: "Kubernetes",
    short: "Kubernetes",
    levels: ["aprofundando"],
    use: "Pods, Deployments, Services, probes e limites de recurso.",
    goal: "Subir a API do Trampo.app em um cluster local e atualizar a versão sem derrubar o serviço.",
  },
  {
    id: "observabilidade",
    name: "Observabilidade",
    short: "Observabilidade",
    levels: ["aprofundando"],
    use: "Métricas, logs e traces: o que medir e quando acordar alguém.",
    goal: "Painel e alerta a partir da telemetria que a API do Trampo.app já emite.",
  },
] as const satisfies readonly StackItem[];

export type StackId = (typeof stack)[number]["id"];

/**
 * Quem depende de quem, pelos fatos dos textos acima e dos cases: a imagem Docker vai para o CI, o Cloud Run e o
 * cluster de estudo; o CI roda os testes de banco e publica os dois produtos. A ligação vale nos dois sentidos.
 */
export const stackLinks: ReadonlyArray<readonly [StackId, StackId]> = [
  ["docker", "kubernetes"],
  ["docker", "cloud"],
  ["docker", "ci"],
  ["docker", "linux"],
  ["typescript", "postgresql"],
  ["typescript", "ci"],
  ["typescript", "cloud"],
  ["postgresql", "ci"],
  ["powershell", "ci"],
  ["ci", "cloud"],
  ["terraform", "cloud"],
  ["observabilidade", "cloud"],
  ["observabilidade", "typescript"],
];
