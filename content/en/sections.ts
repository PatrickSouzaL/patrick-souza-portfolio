import type { SectionId } from "../sections";

export const marks: Record<SectionId, { number: string; label: string }> = {
  projetos: { number: "01", label: "Projects" },
  "trampo-app": { number: "02", label: "Extension, portal and API" },
  lancaqi: { number: "03", label: "Field expenses" },
  "analise-de-disco": { number: "04", label: "PowerShell" },
  aws: { number: "05", label: "Cloud" },
  stack: { number: "06", label: "Tools" },
  sobre: { number: "07", label: "Profile" },
  contato: { number: "08", label: "Contact" },
};
