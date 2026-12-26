import type { CaseStudy, IsoDate } from "./schema";

const TRAMPO_RUN = "https://github.com/PatrickSouzaL/trampo.app/actions/runs/51175730168";
const LANCAQI_RUN = "https://github.com/PatrickSouzaL/LancaQi/actions/runs/51581176120";
const LANCAQI_DOCS = "https://github.com/PatrickSouzaL/LancaQi/blob/main/docs";
const DISCO_REPO = "https://github.com/PatrickSouzaL/Analise-Espaco-Powershell";

export const cases = [
  {
    slug: "trampo-app",
    name: "Trampo.app",
    tagline: "Dá uma nota de 0 a 100 para cada vaga de emprego, pelos seus critérios.",
    definition:
      "Extensão de navegador, portal web e API que analisam vagas de emprego em tempo real e mostram, de 0 a 100, quanto cada uma combina com o que você procura.",
    status: "API e portal estão no ar. A extensão está pronta, mas ainda não foi publicada nas lojas.",
    topics: [
      {
        title: "Por que existe",
        items: [
          "Quem procura emprego abre dezenas de vagas que não servem: presencial, PJ, salário oculto, senioridade trocada.",
          "Pedir a nota direto a uma IA seria opaco e fácil de enganar. Bastaria um texto escondido na vaga pedindo nota 100.",
        ],
      },
      {
        title: "Privacidade",
        items: [
          "Perfil e salário nunca vão para a IA. E-mail, telefone e documento são mascarados antes.",
          "A pretensão salarial é cifrada com AES-256-GCM. O histórico é opcional, vem desligado e expira em 90 dias.",
        ],
      },
      {
        title: "Custo e operação",
        items: [
          "Custo zero: roda inteiro em planos gratuitos, com cota por pessoa.",
          "Se a IA cai, a análise continua só com regras. Se o banco cai, a API recusa em vez de liberar por engano.",
        ],
      },
    ],
    problem: [
      "Quem procura emprego lê dezenas de anúncios que não servem: presencial quando a pessoa só aceita remoto, salário que não fecha, senioridade trocada.",
      "Pedir a nota direto a um modelo de linguagem parece o atalho. Só que a resposta seria opaca, cara e fácil de enganar: bastaria um texto escondido no anúncio pedindo nota 100.",
    ],
    approach: [
      "A extensão lê a página só depois do clique e descarta o texto escondido. A API mascara e-mail, telefone e documento antes de seguir.",
      "Regras decidem primeiro. Se a vaga é presencial e a pessoa só aceita remoto, não há o que perguntar a um modelo.",
      "Quando o texto é ambíguo, o modelo devolve fatos estruturados. Uma guarda recusa o que foge do contrato, e um motor em TypeScript calcula a nota com os pesos da pessoa.",
    ],
    decisions: [
      {
        title: "A nota sai de código, nunca do modelo",
        reason: "Dá para auditar cada ponto, e a vaga não consegue se dar nota 100.",
        tradeoff: "São mais regras para escrever e manter.",
      },
      {
        title: "Perfil e salário não vão para a IA",
        reason: "O modelo vê só o texto público da vaga. A pretensão salarial é cifrada com AES-256-GCM antes de chegar ao banco.",
        tradeoff: "Trocar a chave exige recifrar cada registro na leitura do próprio dono.",
      },
      {
        title: "Quando algo cai, nada abre",
        reason: "Banco ou Redis fora do ar vira erro 503. IA fora do ar vira análise só com regras.",
        tradeoff: "Em uma pane, o serviço prefere recusar a liberar por engano.",
      },
      {
        title: "Deploy sem chave guardada",
        reason:
          "O GitHub Actions entra no Google Cloud por identidade federada, publica a imagem por digest e espera uma aprovação humana.",
        tradeoff: "O pipeline fica mais longo e mais difícil de montar.",
      },
    ],
    stack: [
      { layer: "Extensão", items: ["WXT", "React 19", "Manifest V3"] },
      { layer: "Portal", items: ["Next.js 16", "Tailwind 4", "Vercel"] },
      { layer: "API", items: ["Node.js", "Fastify 5", "Zod 4", "Cloud Run"] },
      { layer: "Dados", items: ["PostgreSQL 17", "RLS", "Upstash Redis"] },
      { layer: "IA", items: ["Groq", "Workers AI"] },
      { layer: "Entrega", items: ["GitHub Actions", "Artifact Registry", "Secret Manager"] },
    ],
    evidence: [
      { value: "10.255", label: "testes nos sete pacotes", source: TRAMPO_RUN, verifiedAt: "2026-12-24" },
      { value: "100%", label: "de cobertura nesses pacotes", source: TRAMPO_RUN, verifiedAt: "2026-12-24" },
      { value: "272", label: "testes contra Postgres real", source: TRAMPO_RUN, verifiedAt: "2026-12-24" },
      {
        value: "38",
        label: "decisões de arquitetura (ADRs)",
        source: "https://github.com/PatrickSouzaL/trampo.app/tree/master/docs/arquitetura/ADRs",
        verifiedAt: "2026-12-24",
      },
    ],
    limits: [
      "A extensão ainda não está nas lojas. O pacote está pronto, a publicação não.",
      "O conjunto de avaliação tem 83 casos, 63 reais e 20 sintéticos. É pouco para afirmar precisão geral.",
      "Tudo roda em planos gratuitos, com cota. É um projeto de portfólio, sem promessa de disponibilidade.",
    ],
    figure: "gate",
    shot: {
      src: "/assets/trampo-portal.webp",
      alt: "Página inicial do portal do Trampo, com o login e os três passos de uso",
      width: 1366,
      height: 880,
      caption: "Portal do Trampo.app, capturado em 24/12/2026.",
    },
    links: {
      repo: "https://github.com/PatrickSouzaL/trampo.app",
      live: { href: "https://trampo-app-portal.vercel.app/", label: "Abrir o portal" },
    },
  },
  {
    slug: "lancaqi",
    name: "LançaQi",
    tagline: "Reembolso e quilometragem de equipes de campo, com fechamento auditável.",
    definition:
      "Sistema de reembolso e controle de quilometragem para equipes de campo. O analista lança, o gestor aprova, e a quinzena fecha com valores que dá para auditar.",
    status: "No ar, com cadastro aberto. Projeto independente.",
    topics: [
      {
        title: "Problema",
        items: [
          "Equipes de campo controlam quilometragem, pedágio e hospedagem em planilha. O valor depende de quem preencheu, e a aprovação não deixa rastro.",
          "O LançaQi substitui a planilha por lançamento, aprovação com motivo e fechamento quinzenal por analista e cliente.",
        ],
      },
      {
        title: "Arquitetura e segurança",
        items: [
          "SaaS multi-tenant: várias empresas no mesmo sistema, cada uma isolada das outras.",
          "O navegador nunca define valores. O servidor calcula, e o PostgreSQL refaz a conta e valida cada mudança de status com triggers.",
          "Row Level Security (RLS) isola oito tabelas por empresa.",
        ],
      },
      {
        title: "Stack e engenharia",
        items: [
          "Next.js 16, React 19, TypeScript strict, Tailwind CSS 4 e Supabase com PostgreSQL. Exporta em CSV, XLSX e PDF.",
          "160 testes em quatro camadas: 67 de unidade, 27 de banco e RLS, 6 de HTTP e 60 de ponta a ponta com Playwright.",
          "Modelo de ameaças público, com 13 ameaças documentadas.",
        ],
      },
    ],
    problem: [
      "Equipes que atendem na rua acumulam quilometragem, pedágio e hospedagem. Em planilha e mensagem, o valor depende de quem preencheu e a aprovação não deixa rastro.",
      "O LançaQi nasceu de uma necessidade interna de reembolso, já descontinuada. Refiz a arquitetura para atender várias empresas e hoje mantenho o projeto por conta própria.",
    ],
    approach: [
      "O analista lança a despesa, o gestor aprova ou nega com motivo, e a quinzena fecha com relatório em XLSX, PDF ou CSV.",
      "O navegador mostra só uma prévia. O servidor calcula com as taxas da empresa, e um trigger no banco refaz a conta antes de gravar.",
      "Toda linha pertence a uma empresa. Oito tabelas têm RLS, e chaves compostas recusam referência cruzada.",
    ],
    decisions: [
      {
        title: "A regra de valor mora em dois lugares",
        reason: "Uma chamada direta à API não consegue forjar um reembolso. Um teste confere o mesmo centavo nos dois lados.",
        tradeoff: "Mudou a regra, muda em dois arquivos.",
      },
      {
        title: "O isolamento é do banco, não da tela",
        reason: "A chave pública do Supabase é mesmo pública. A RLS precisa se sustentar sozinha.",
        tradeoff: "Migrations e testes dão mais trabalho.",
      },
      {
        title: "O convite guarda só o hash do token",
        reason: "O link vale para um e-mail, uma vez, por sete dias. Se vazar, não serve a outra pessoa.",
        tradeoff: "Perdeu o link, precisa de um convite novo.",
      },
      {
        title: "O modelo de ameaças é público",
        reason: "São 13 ameaças, com o que foi corrigido e o que segue aberto.",
        tradeoff: "Os limites ficam à vista. É de propósito.",
      },
    ],
    stack: [
      { layer: "Aplicação", items: ["Next.js 16", "React 19", "TypeScript"] },
      { layer: "Interface", items: ["Tailwind 4", "shadcn/ui"] },
      { layer: "Dados", items: ["Supabase", "PostgreSQL", "RLS"] },
      { layer: "Validação", items: ["Zod 4"] },
      { layer: "Relatórios", items: ["ExcelJS", "PDFKit"] },
      { layer: "Testes", items: ["node:test", "PGlite", "Playwright", "axe"] },
    ],
    evidence: [
      { value: "160", label: "testes em quatro camadas", source: LANCAQI_RUN, verifiedAt: "2026-12-24" },
      { value: "60", label: "fluxos testados no navegador", source: LANCAQI_RUN, verifiedAt: "2026-12-24" },
      {
        value: "8",
        label: "tabelas isoladas por RLS",
        source: `${LANCAQI_DOCS}/01-arquitetura/banco-e-rls.md`,
        verifiedAt: "2026-12-24",
      },
      {
        value: "13",
        label: "ameaças documentadas",
        source: `${LANCAQI_DOCS}/02-seguranca/threat-model.md`,
        verifiedAt: "2026-12-24",
      },
    ],
    limits: [
      "Excluir uma despesa ainda apaga a trilha de decisões dela. A correção está proposta no ADR-004.",
      "Marcar um lote como pago ainda não entra na trilha.",
      "Os limites de data da despesa valem na aplicação, ainda não no banco.",
    ],
    figure: "forge",
    shot: {
      src: "/assets/lancaqi-aprovacoes.webp",
      alt: "Tela de aprovações do LançaQi, com despesas fictícias aguardando decisão",
      width: 1600,
      height: 900,
      caption: "Fila de aprovação do LançaQi, com dados fictícios.",
    },
    links: {
      repo: "https://github.com/PatrickSouzaL/LancaQi",
      live: { href: "https://lanca-qi.vercel.app/", label: "Abrir o LançaQi" },
    },
  },
  {
    slug: "analise-de-disco",
    name: "Análise de disco e hardware",
    tagline: "Diz o que ocupa o disco e se a máquina está saudável, em um só relatório.",
    definition:
      "Ferramenta em PowerShell que uso todo dia na operação de MSP. Em segundos, mostra o que ocupa o disco de verdade e lê a saúde física da máquina inteira.",
    status: "Em uso diário no trabalho, com o código completo no GitHub.",
    topics: [
      {
        title: "Espaço de verdade",
        items: [
          "Um arquivo do OneDrive ou do SharePoint pode aparecer com 4 GB na pasta e não ocupar nada. A ferramenta separa o que está no disco do que está só na nuvem.",
          "A varredura é em C#, compilado na hora, e não conta duas vezes o que é atalho de pasta.",
        ],
      },
      {
        title: "Saúde do armazenamento",
        items: [
          "Vida útil, temperatura e erros do SSD ou do HD, lidos do controlador do disco (SMART e NVMe).",
          "Se o controlador não responde, entram os contadores do Windows. O relatório sempre diz de onde veio cada número.",
        ],
      },
      {
        title: "Memória RAM",
        items: ["Uso real, slots ocupados e velocidade nominal contra a efetiva. É assim que aparece o pente rodando abaixo do que poderia."],
      },
      {
        title: "Recomendações automáticas",
        items: ["18 regras cruzam disco, memória e sistema. Cada recomendação traz a gravidade, a ação e a evidência que a disparou."],
      },
    ],
    problem: [
      "O chamado chega como \"o computador está lento\" ou \"o disco encheu\". Descobrir a causa pede várias ferramentas: uma para espaço, outra para a saúde do SSD, outra para a memória.",
      "E a soma das pastas engana. Arquivo que está só na nuvem informa o tamanho cheio, e atalho de pasta conta duas vezes.",
    ],
    approach: [
      "Um único arquivo .ps1 varre o disco inteiro, sem instalar nada, e separa o espaço local do que está só na nuvem pelos atributos do Windows.",
      "Em seguida, pergunta ao controlador do disco a vida útil, a temperatura e os erros. A memória é medida antes da varredura, para a ferramenta não culpar a máquina pelo próprio esforço.",
      "As regras cruzam os dados e o resultado sai em três formatos: HTML para quem atende, JSON para integrar e uma linha de texto para o RMM.",
    ],
    decisions: [
      {
        title: "Um arquivo só, sem módulo externo",
        reason: "Funciona em qualquer Windows com PowerShell 5.1 e chega à máquina pelo próprio RMM.",
        tradeoff: "São 4.782 linhas em um arquivo.",
      },
      {
        title: "Nenhum número sem origem",
        reason: "Adaptador USB e controladora RAID costumam bloquear a leitura. O relatório mostra se o dado veio do disco ou do Windows.",
        tradeoff: "Há casos em que a resposta honesta é \"não informado\".",
      },
      {
        title: "Disco crítico não é erro de execução",
        reason: "O script termina com sucesso sempre que conclui. A gravidade vai no texto, e o RMM não confunde falha com diagnóstico.",
        tradeoff: "Quem monitora precisa ler a linha de resultado, não só o código de saída.",
      },
      {
        title: "O relatório tem prazo de validade",
        reason: "Ele contém nomes de pasta e de perfil. Os antigos são apagados depois de 15 dias.",
        tradeoff: "O histórico longo precisa ser guardado em outro lugar.",
      },
    ],
    stack: [
      { layer: "Script", items: ["PowerShell 5.1", "PowerShell 7"] },
      { layer: "Varredura", items: ["C#", "API do Windows"] },
      { layer: "Hardware", items: ["NVMe", "SMART", "CIM"] },
      { layer: "Saída", items: ["HTML", "JSON", "stdout"] },
    ],
    evidence: [
      { value: "18", label: "regras de diagnóstico", source: DISCO_REPO, verifiedAt: "2026-12-24" },
      { value: "3", label: "saídas: HTML, JSON e linha para o RMM", source: DISCO_REPO, verifiedAt: "2026-12-24" },
      { value: "5.1 e 7", label: "versões do PowerShell", source: DISCO_REPO, verifiedAt: "2026-12-24" },
      { value: "0", label: "módulos para instalar", source: DISCO_REPO, verifiedAt: "2026-12-24" },
    ],
    limits: [
      "Ler a saúde direto do disco exige PowerShell como administrador. Sem isso, vale o que o Windows informa.",
      "Adaptador USB e controladora RAID podem bloquear a leitura do SMART.",
      "O ganho de velocidade sobre o Get-ChildItem ainda não foi medido com método. Por isso não aparece aqui.",
    ],
    figure: "report",
    links: { repo: DISCO_REPO },
  },
] as const satisfies readonly CaseStudy[];

/**
 * O teste do prompt `p4` no Trampo.app (ADR-035, 2026-12-14). As posições seguem a ordem do
 * conjunto de avaliação: 63 vagas reais e depois 20 sintéticas, cada grupo em ordem alfabética.
 */
export const promptGate = {
  title: "Por que eu testo o prompt antes de trocar",
  text: "Escrevi um prompt novo que zerou as falhas em dez vagas. O conjunto completo de avaliação mostrou o contrário.",
  source:
    "https://github.com/PatrickSouzaL/trampo.app/blob/master/docs/arquitetura/ADRs/ADR-035-workers-ai-json-object.md",
  sample: { total: 10, refused: 0 },
  full: { total: 83, real: 63, limit: 2, refusedAt: [3, 14, 37, 56, 59, 61] as readonly number[] },
  seniority: { before: "97,6%", after: "80,7%" },
};

/** Taxas de exemplo da página pública do LançaQi, em centavos por km. */
/**
 * O que se pode tentar contra as regras, e a camada que barra cada tentativa, contada a partir do navegador. As respostas
 * são as do código público do LançaQi (`20261222120200_despesas_integridade.sql`): em quilometragem o valor enviado é
 * descartado e a conta é refeita; mudança de status fora da ordem gera erro; e a RLS devolve só as linhas da empresa.
 */
export const attacks = [
  { chip: null, label: "Enviar um valor inventado", stop: 1, answer: "Ignorou os {claimed} enviados e calculou {value}, por 9 km de moto na taxa da empresa." },
  { chip: "paga", label: "Marcar como paga sem aprovação", stop: 2, answer: "Transição de status inválida: PENDENTE para PAGO." },
  { chip: "outra empresa", label: "Ler as despesas de outra empresa", stop: 3, answer: "0 linhas. Cada consulta só enxerga as próprias." },
] as const satisfies ReadonlyArray<{ chip: string | null; label: string; stop: number; answer: string }>;

export const forgeRates = { moto: 65, carro: 120 } as const;

export const forgeNote =
  "Simulação no seu navegador, com a mesma conta do LançaQi e taxas fictícias. Repare em 8,7 km de moto: em ponto flutuante a conta dá 5,654999 e perderia um centavo. O cálculo em centésimos inteiros grava R$ 5,66.";

/**
 * Fila de exemplo do LançaQi: as mesmas despesas fictícias da captura publicada, em centavos.
 * Pessoas e valores não existem.
 */
export const approvalQueue = {
  title: "Aguardando aprovação",
  approve: "Aprovar a próxima",
  restart: "Recomeçar a fila",
  stamp: "Aprovado",
  empty: "Fila vazia. A quinzena pode fechar.",
  zoom: "Ampliar a tela real",
  rule: "ver a regra",
  items: [
    { who: "Caio Fontes", kind: "Moto, 9 km", cents: 450, date: "2026-12-23" },
    { who: "Mirela Tavares", kind: "Escritório", cents: 3000, date: "2026-12-23" },
    { who: "Ana Beatriz Lima", kind: "Pedágio", cents: 5895, date: "2026-12-22" },
    { who: "Caio Fontes", kind: "Almoço com cliente", cents: 7230, date: "2026-12-22" },
    { who: "Ana Beatriz Lima", kind: "Carro, 18,5 km", cents: 1850, date: "2026-12-21" },
    { who: "Mirela Tavares", kind: "Carro, 20,5 km", cents: 2050, date: "2026-12-21" },
  ],
} as const satisfies {
  items: ReadonlyArray<{ who: string; kind: string; cents: number; date: IsoDate }>;
  [text: string]: unknown;
};

/**
 * Por onde passa um valor no LançaQi: o que cada camada faz, na ordem. `rule` é a regra que ela impõe, e aparece no
 * hover, no foco ou no toque. As frases são as mesmas do case, para não haver duas versões do mesmo fato.
 */
export const valueFlow = [
  {
    layer: "Navegador",
    role: "Mostra uma prévia",
    detail: "O número da tela é só informativo.",
    rule: "O navegador nunca define valores.",
  },
  {
    layer: "Servidor",
    role: "Calcula o valor",
    detail: "Usa as taxas da empresa, não as do pedido.",
    rule: "Uma chamada direta à API não consegue forjar um reembolso.",
  },
  {
    layer: "PostgreSQL",
    role: "Refaz a conta",
    detail: "Um trigger recusa valor ou status fora da regra.",
    rule: "Um teste confere o mesmo centavo nos dois lados.",
  },
  {
    layer: "RLS",
    role: "Isola a empresa",
    detail: "Cada consulta só enxerga as próprias linhas.",
    rule: "Oito tabelas têm RLS, e chaves compostas recusam referência cruzada.",
  },
] as const;
