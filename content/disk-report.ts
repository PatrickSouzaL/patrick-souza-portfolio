/**
 * Relatório de exemplo da ferramenta de disco e hardware. A máquina não existe: nome, usuário, pastas e medidas
 * são inventados, com as somas fechando. O formato, as regras e os textos seguem a ferramenta pública.
 * Nunca troque estes valores pelos de uma máquina real.
 */

export interface Folder {
  name: string;
  gb: number;
  children: ReadonlyArray<{ name: string; gb: number }>;
  note?: string;
}

export const reportNote =
  "Prévia do relatório HTML que a ferramenta gera. A máquina, o usuário, as pastas e os valores são fictícios. As regras de diagnóstico são as do código público.";

export const machine = {
  host: "WKSTN-LAB-01",
  user: "CORP\\Analista",
  os: "Windows 11 Pro",
  scan: "00:00:12",
} as const;

export const disk = {
  totalGb: 474.72,
  usedGb: 413.52,
  freeGb: 61.2,
  /** O que a varredura encontrou no disco. O resto do usado é do próprio Windows e fica declarado. */
  localGb: 392.85,
  cloudGb: 186.4,
  files: 842_316,
  folders: 131_904,
  cleanableGb: 18.74,
} as const;

export type Status = "ok" | "atencao" | "info";

export const hardware = [
  {
    name: "SSD NVMe de 512 GB",
    status: "ok",
    verdict: "Saudável",
    readings: [
      { label: "Vida útil", value: "96%", share: 0.96 },
      { label: "Temperatura", value: "41 °C", celsius: 41 },
      { label: "Erros de mídia", value: "0" },
      { label: "Horas ligado", value: "5.212" },
    ],
    source: "Lido do controlador do disco (NVMe, log 02h)",
  },
  {
    name: "Memória RAM de 8 GB",
    status: "atencao",
    verdict: "Atenção",
    readings: [
      { label: "Em uso", value: "89%", share: 0.89 },
      { label: "Slots", value: "1 de 2" },
      { label: "Nominal", value: "3.200 MT/s" },
      { label: "Efetiva", value: "2.666 MT/s" },
    ],
    source: "Medida antes da varredura, para não culpar a máquina pelo teste",
  },
] as const satisfies ReadonlyArray<{
  name: string;
  status: Status;
  verdict: string;
  /** `share` só existe onde o valor é parte de um todo: é o que vira medidor. `celsius` é a leitura que oscila. */
  readings: ReadonlyArray<{ label: string; value: string; share?: number; celsius?: number }>;
  source: string;
}>;

export const slots = [
  { name: "DIMM A", content: "8 GB DDR4" },
  { name: "DIMM B", content: null },
] as const;

/** Título, texto e ação das regras públicas da ferramenta, preenchidos com a máquina fictícia. */
export const advice = [
  {
    severity: "Alta",
    status: "atencao",
    title: "Espaço livre abaixo do limite seguro",
    text: "Unidade C: com 12,9% livre.",
    action: "Executar os itens \"Seguro limpar\" do relatório: 18,74 GB recuperáveis.",
    rule: "HW-DISK-006",
  },
  {
    severity: "Média",
    status: "atencao",
    title: "Memória física sob carga alta",
    text: "Uso em 89% (6,98 de 7,84 GB), sem folga para picos de carga.",
    action: "Conferir no manual do fabricante quanto a placa aceita. Há um slot livre.",
    rule: "HW-MEM-007",
  },
  {
    severity: "Informativa",
    status: "info",
    title: "Memória abaixo da velocidade nominal",
    text: "O pente é de 3.200 MT/s e opera a 2.666. Costuma ser limite da plataforma, não defeito.",
    action: "Conferir na BIOS se há perfil de memória disponível.",
    rule: "HW-MEM-004",
  },
] as const satisfies ReadonlyArray<{
  severity: "Alta" | "Média" | "Informativa";
  status: Status;
  title: string;
  text: string;
  action: string;
  rule: string;
}>;

export const folders: readonly [Folder, ...Folder[]] = [
  {
    name: "Users",
    gb: 201.46,
    note: "Mais 186,40 GB do OneDrive aparecem na pasta, mas estão só na nuvem.",
    children: [
      { name: "AppData\\Local", gb: 84.3 },
      { name: "Downloads", gb: 52.74 },
      { name: "OneDrive - Contoso", gb: 38.12 },
      { name: "Documents", gb: 19.88 },
      { name: "Public", gb: 6.42 },
    ],
  },
  {
    name: "Program Files",
    gb: 61.9,
    children: [
      { name: "Contoso ERP", gb: 24.6 },
      { name: "WindowsApps", gb: 18.5 },
      { name: "Microsoft Office", gb: 11.2 },
      { name: "dotnet", gb: 3.1 },
      { name: "Demais pastas", gb: 4.5 },
    ],
  },
  {
    name: "Windows",
    gb: 48.72,
    note: "WinSxS se limpa pelo DISM, nunca à mão.",
    children: [
      { name: "WinSxS", gb: 17.9 },
      { name: "System32", gb: 14.62 },
      { name: "SoftwareDistribution", gb: 7.36 },
      { name: "Installer", gb: 5.84 },
      { name: "Demais pastas", gb: 3 },
    ],
  },
  {
    name: "ProgramData",
    gb: 34.18,
    children: [
      { name: "Package Cache", gb: 12.4 },
      { name: "Contoso\\Logs", gb: 11.38 },
      { name: "Microsoft", gb: 8.1 },
      { name: "Demais pastas", gb: 2.3 },
    ],
  },
  {
    name: "Arquivos na raiz",
    gb: 22.1,
    children: [
      { name: "pagefile.sys", gb: 18.94 },
      { name: "hiberfil.sys", gb: 3.14 },
      { name: "swapfile.sys", gb: 0.02 },
    ],
  },
  {
    name: "Program Files (x86)",
    gb: 17.64,
    children: [
      { name: "Microsoft", gb: 9.12 },
      { name: "Contoso ERP", gb: 5.3 },
      { name: "Demais pastas", gb: 3.22 },
    ],
  },
  { name: "Temp", gb: 6.85, note: "Seguro limpar.", children: [{ name: "Instaladores antigos", gb: 4.92 }, { name: "Demais arquivos", gb: 1.93 }] },
];
