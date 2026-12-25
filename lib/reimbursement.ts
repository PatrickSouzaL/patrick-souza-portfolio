/** Mesma conta do LançaQi: centésimos inteiros, para bater com o `round(km * taxa, 2)` do Postgres. */
export function reimbursementCents(km: number, rateCents: number): number {
  return Math.round((Math.round(km * 100) * rateCents) / 100);
}

/** O que sairia em ponto flutuante, como uma conta ingênua faria. */
export function naiveCents(km: number, rateCents: number): number {
  return Math.round(km * (rateCents / 100) * 100);
}
