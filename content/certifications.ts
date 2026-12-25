import type { Certification, Topic } from "./schema";

export const awsIntro = "O que cada prova cobrou de teoria e onde essa teoria já encontrou a prática.";

/** Título do acordeão com os assuntos da prova. */
export const awsStudied = "O que a prova cobrou";

export const certifications = [
  {
    kind: "verificada",
    name: "AWS Certified AI Practitioner",
    issuer: "Amazon Web Services",
    issuedAt: "2026-08-22",
    expiresAt: "2029-08-22",
    verifyUrl: "https://www.credly.com/badges/be6e792a-01d0-45ac-acba-b10530c2b40f",
    badge: {
      src: "/assets/aws-ai-practitioner.webp",
      alt: "Badge AWS Certified AI Practitioner",
      width: 600,
      height: 600,
    },
    summary: "Como os modelos de linguagem funcionam por dentro, onde falham e como medir se a resposta presta.",
    studied: [
      "Arquitetura de modelos fundacionais (LLMs): tokens, embeddings, janela de contexto e parâmetros de inferência.",
      "RAG, ajuste fino ou prompt: quando cada um resolve, e o custo de cada escolha.",
      "Engenharia e avaliação de prompts: a métrica vem antes do teste, não depois.",
      "Segurança e governança de IA generativa: alucinação, viés, vazamento de dados e prompt injection.",
      "Serviços da AWS para IA: Amazon Bedrock e SageMaker.",
    ],
    applied: {
      title: "Onde a teoria virou prática",
      text: "No Trampo.app, fora da AWS. A IA só extrai fatos, a vaga passa por uma barreira contra prompt injection, e um prompt novo só entra depois de rodar 83 casos de avaliação. Foi assim que reprovei um prompt que parecia pronto.",
    },
  },
  {
    kind: "verificada",
    name: "AWS Certified Cloud Practitioner",
    issuer: "Amazon Web Services",
    issuedAt: "2026-11-14",
    expiresAt: "2029-11-14",
    verifyUrl: "https://www.credly.com/badges/93cd01c6-5c0f-4558-9598-6fef861bc68e",
    badge: {
      src: "/assets/aws-cloud-practitioner.webp",
      alt: "Badge AWS Certified Cloud Practitioner",
      width: 600,
      height: 600,
    },
    summary: "Como desenhar, proteger e pagar uma arquitetura na nuvem.",
    studied: [
      "Arquitetura: regiões, zonas de disponibilidade, elasticidade e tolerância a falhas.",
      "Responsabilidade compartilhada: o que a AWS protege e o que continua sendo meu.",
      "Identidade: IAM com menor privilégio, papéis e MFA.",
      "Rede: VPC, sub-redes públicas e privadas, Internet Gateway e Security Groups.",
      "FinOps: modelos de cobrança, orçamento e o que segue na fatura com a máquina parada.",
    ],
    applied: {
      title: "Onde a teoria virou prática",
      text: "Em laboratório, na trilha DevOps da FIAP. Ainda não opero AWS em produção: hoje, minha nuvem em produção é Google Cloud e Vercel.",
    },
  },
  { kind: "declarada", name: "HCIA Cloud Service", issuer: "Huawei" },
  { kind: "declarada", name: "NDG Linux Essentials", issuer: "Cisco Networking Academy" },
  { kind: "declarada", name: "Scrum Fundamentals Certified", issuer: "SCRUMstudy" },
] as const satisfies readonly Certification[];

/**
 * O que acontece quando uma zona de disponibilidade cai, como a documentação da AWS descreve: o balanceador só manda
 * tráfego para alvos saudáveis, o banco Multi-AZ passa para a cópia da outra zona sem trocar de endereço, e o Auto
 * Scaling repõe as máquinas em uma zona que está de pé. É simulação de estudo, e a página diz isso.
 */
export const awsFailover = {
  title: "Uma VPC em duas zonas",
  note: "Simulação de estudo do que a prova chama de tolerância a falhas. Não é um ambiente em produção.",
  zones: ["Zona A", "Zona B"],
  drop: "Derrubar a {zone}",
  restore: "Restaurar as duas",
  traffic: "{share} do tráfego",
  off: "fora do ar",
  parts: {
    internet: "Internet",
    vpc: "VPC",
    gateway: "Internet Gateway",
    publicNet: "Sub-rede pública",
    privateNet: "Sub-rede privada",
    database: "Banco",
    standby: "Banco reserva",
  },
  steady: "As duas zonas dividem o tráfego. Derrube uma e veja o que a outra faz.",
  events: [
    "A {down} saiu do ar.",
    "As verificações de saúde falham, e o balanceador para de mandar tráfego para lá.",
    "O banco reserva assume na {up}, no mesmo endereço.",
    "O Auto Scaling repõe as máquinas na {up}.",
    "Serviço no ar, com uma zona só.",
  ],
  noticeDown: "aws, simulação: {zone} fora do ar",
  noticeUp: "aws, simulação: serviço no ar",
} as const;

/** Laboratórios da trilha DevOps da FIAP. Estudo prático, nunca apresentado como operação em produção. */
export const awsLabsNote = "Exercícios da trilha DevOps da FIAP, em conta de estudo.";

export const awsLabs = [
  {
    title: "Identidade com menor privilégio",
    items: [
      "MFA no usuário root e uma identidade para a pessoa no Console, separada da que a CLI usa.",
      "Política própria para a CLI, a LabEC2CliPolicy, só com o que o exercício pede.",
    ],
  },
  {
    title: "Rede e ciclo de vida da EC2",
    items: [
      "VPC, sub-redes por zona, Internet Gateway e o NAT 1:1 que liga o IP público ao privado.",
      "stopped ou terminated: o disco continua na fatura em um caso e some no outro.",
    ],
  },
  {
    title: "Automação com AWS CLI v2",
    items: [
      "Perfis nomeados no PowerShell, e sts get-caller-identity antes de qualquer comando.",
      "Filtros JMESPath com --query, Security Group restrito por CIDR e diagnóstico de SSH atrás de CGNAT.",
    ],
  },
] as const satisfies readonly Topic[];
