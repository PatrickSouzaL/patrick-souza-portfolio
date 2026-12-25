import type { Certification, IsoMonth, Milestone } from "../content/schema.ts";

/** Trabalho, formação e certificações em uma sequência só: a data de início decide, do mais novo para o mais antigo. */
export function timeline(milestones: readonly Milestone[], certifications: readonly Certification[]): readonly Milestone[] {
  const issued = certifications.flatMap((item): Milestone[] =>
    item.kind === "verificada"
      ? [{ kind: "certificacao", title: item.name, place: item.issuer, start: item.issuedAt.slice(0, 7) as IsoMonth }]
      : [],
  );
  return [...milestones, ...issued].sort((a, b) => b.start.localeCompare(a.start));
}
