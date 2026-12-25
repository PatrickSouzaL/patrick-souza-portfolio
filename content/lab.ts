import type { LabSnippet } from "./schema";

export const labPage = {
  description: "Problemas de operação resolvidos em PowerShell, com trechos genéricos testados no 5.1 e no 7.",
  lead: "Problemas que aparecem no dia a dia de quem cuida de muitas máquinas, cada um com um trecho de código para copiar.",
  scope:
    "Tudo funciona no PowerShell 5.1, que já vem no Windows, e no 7. Os trechos são genéricos e passam pelos mesmos testes nas duas versões.",
  closing: {
    title: "Onde essas ideias se juntam",
    text: "A ferramenta de análise de disco e hardware usa várias delas em um só arquivo, com o código completo no GitHub. No fim, ela escreve uma linha que o RMM consegue ler:",
    resultNote: "Exemplo do README da ferramenta, com a máquina fictícia PC01.",
  },
} as const;

/** Trechos genéricos, com a ideia central de cada ferramenta. Todos passam pelos testes no 5.1 e no 7. */
export const lab = [
  {
    slug: "saude-da-maquina",
    title: "Saúde do disco e da memória em uma leitura só",
    problem: "O chamado diz \"está lento\", e a troca de peça vira palpite.",
    insight:
      "O Windows já guarda os contadores do SSD, os slots e as duas velocidades da memória. Quando uma leitura falta, o retorno diz que falta, em vez de mostrar zero.",
    file: "saude-da-maquina.ps1",
    runtime: "PowerShell 5.1 e 7",
    impact: "Só leitura",
  },
  {
    slug: "uso-real-do-disco",
    title: "O arquivo que existe, mas não ocupa disco",
    problem: "Um arquivo que só está na nuvem informa o tamanho cheio e distorce qualquer relatório.",
    insight:
      "O Windows marca esse arquivo com três atributos. Basta testar os bits para separar o que ocupa disco do que só aparece na pasta.",
    file: "uso-real-do-disco.ps1",
    runtime: "PowerShell 5.1 e 7",
    impact: "Só leitura",
  },
  {
    slug: "desvio-do-relogio",
    title: "Conferir o relógio quando o NTP está bloqueado",
    problem: "Relógio com mais de cinco minutos de desvio derruba login por Kerberos. E há rede que bloqueia a porta do NTP.",
    insight:
      "Todo servidor HTTPS informa a hora no cabeçalho Date. A resolução é de um segundo, o bastante para achar o desvio, não para sincronia fina.",
    file: "desvio-do-relogio.ps1",
    runtime: "PowerShell 5.1 e 7",
    impact: "Só leitura",
  },
  {
    slug: "gravacao-atomica",
    title: "Um relatório que nunca é lido pela metade",
    problem: "O coletor passa enquanto o script ainda grava, lê meio JSON e abre um alerta falso.",
    insight: "Grave em um arquivo temporário e troque no fim. Quem lê encontra a versão antiga ou a nova, nunca a incompleta.",
    file: "gravacao-atomica.ps1",
    runtime: "PowerShell 5.1 e 7",
    impact: "Altera, com -WhatIf",
  },
  {
    slug: "roteiro-com-ensaio",
    title: "Desligamento em etapas, com ensaio",
    problem: "Desligar uma conta são várias telas e uma ordem certa. Pular uma etapa só aparece semanas depois.",
    insight: "O plano fica explícito, o -WhatIf mostra cada passo sem executar, e a primeira falha interrompe o resto.",
    file: "roteiro-com-ensaio.ps1",
    runtime: "PowerShell 5.1 e 7",
    impact: "Altera, com -WhatIf",
  },
] as const satisfies readonly LabSnippet[];

/** Textos de apoio da ferramenta de disco e hardware. O case completo está em `cases.ts`. */
export const diskTool = {
  file: "saude-da-maquina.ps1",
  fileTitle: "Saúde do disco e da memória",
  codeNote:
    "Este é um trecho genérico com a ideia central: ler disco e memória pelos contadores do Windows. A ferramenta completa, com varredura e leitura direta do controlador, está no GitHub.",
} as const satisfies { file: LabSnippet["file"]; fileTitle: string; codeNote: string };

/** Exemplo do README público da ferramenta de disco, com a máquina fictícia PC01. */
export const resultLine = "RESULT|status=OK|host=PC01|livreGB=38.2|nuvemGB=91.3|liberavelGB=22.6|saudeDisco=Ok";
