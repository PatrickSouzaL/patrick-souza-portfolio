import type { Milestone, Profile } from "./schema";

export const profile = {
  name: "Patrick Souza",
  role: "Infraestrutura, Cloud & Automação",
  employer: "Hype Tecnologia",
  location: "Belo Horizonte, MG",
  headline: "Infraestrutura, automação e sistemas feitos para produção.",
  intro: [
    "Atuo com infraestrutura e automação na Hype Tecnologia (MSP).",
    "Construo ferramentas em PowerShell e aplicações fullstack, com foco em segurança, testes automatizados e cloud.",
  ],
  description:
    "Patrick Souza atua com infraestrutura, cloud e automação em Belo Horizonte. Constrói ferramentas em PowerShell e aplicações fullstack com segurança e testes.",
  portrait: {
    src: "/assets/patrick-souza.webp",
    alt: "Patrick Souza, de braços cruzados e camisa azul, sorrindo para a câmera",
    width: 848,
    height: 1060,
    depth: "/assets/patrick-souza-profundidade.webp",
  },
  card: {
    src: "/assets/cartao.png",
    alt: "Patrick Souza. Infraestrutura, automação e sistemas feitos para produção.",
    width: 1200,
    height: 630,
  },
  about:
    "Comecei em 2022 montando redes físicas. Hoje administro os ambientes de várias empresas na Hype Tecnologia, um provedor de serviços de TI gerenciados, e escrevo as ferramentas que uso no trabalho.",
  facts: [
    { label: "Base", value: "Belo Horizonte, MG" },
    { label: "Formação", value: "Ciência da Computação, em curso" },
    { label: "Foco atual", value: "DevOps, AWS e automação" },
    { label: "Idiomas", value: "Português, inglês B2, espanhol A2" },
  ],
  closing: {
    title: "Vamos conversar",
    lines: [
      "Sou Patrick Souza, analista de infraestrutura que também escreve o software que usa.",
      "Procuro projetos, trocas técnicas e oportunidades em Infraestrutura, Cloud, DevOps e Automação.",
    ],
  },
} as const satisfies Profile;

/** Datas do currículo. As certificações entram na linha do tempo a partir de `certifications.ts`. */
export const milestones = [
  {
    kind: "trabalho",
    title: "Analista de TI Pleno, N2 e N3",
    place: "Hype Tecnologia, Belo Horizonte",
    start: "2025-09",
    end: "atual",
    detail:
      "Identidade, endpoints, redes e backup de várias empresas, com Microsoft 365, Entra ID e Intune. Desenvolvo as ferramentas de diagnóstico e manutenção em PowerShell e Python.",
  },
  {
    kind: "trabalho",
    title: "Consultor de infraestrutura cloud e desenvolvimento web",
    place: "Projetos independentes, remoto",
    start: "2024-04",
    end: "atual",
    detail: "Servidores Linux com Docker, DNS e WAF na Cloudflare, e aplicações em Next.js com PostgreSQL.",
  },
  {
    kind: "formacao",
    title: "Bacharelado em Ciência da Computação",
    place: "Centro Universitário Newton Paiva",
    start: "2023-10",
    end: "2027-08",
    detail: "Em andamento, com conclusão prevista para agosto de 2027.",
  },
  {
    kind: "trabalho",
    title: "Auxiliar de suporte e Analista Júnior, N1 e N2",
    place: "Hype Tecnologia, Belo Horizonte",
    start: "2023-07",
    end: "2025-09",
    detail: "Incidentes de rede e sistema operacional, e migração de serviços locais para o Microsoft 365.",
  },
  {
    kind: "trabalho",
    title: "Aprendiz em infraestrutura e redes",
    place: "Construtora em Nova Lima, MG",
    start: "2022-07",
    end: "2023-07",
    detail: "Cabeamento estruturado e montagem de ativos de rede.",
  },
  {
    kind: "formacao",
    title: "Técnico em Desenvolvimento de Sistemas",
    place: "SENAI CTTI MG",
    start: "2021-10",
    end: "2023-04",
  },
] as const satisfies readonly Milestone[];
