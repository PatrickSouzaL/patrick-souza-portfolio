/** Numeração e assunto de cada seção da home, na ordem da página. Nunca repete o título que vem logo abaixo. */
export const marks = {
  projetos: { number: "01", label: "Projetos" },
  "trampo-app": { number: "02", label: "Extensão, portal e API" },
  lancaqi: { number: "03", label: "Reembolso de campo" },
  "analise-de-disco": { number: "04", label: "PowerShell" },
  aws: { number: "05", label: "Nuvem" },
  stack: { number: "06", label: "Ferramentas" },
  sobre: { number: "07", label: "Perfil" },
  contato: { number: "08", label: "Contato" },
} as const;

export type SectionId = keyof typeof marks;
