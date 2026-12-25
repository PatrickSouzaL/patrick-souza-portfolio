/**
 * O telefone fica em `content/contact.ts` embaralhado, e só vira número depois de um clique.
 * Isto afasta coletores automáticos; não é sigilo: quem ler o código consegue desfazer.
 */
const A = 97;
const LETTERS = 26;

const shift = (index: number) => (index * 7 + 5) % LETTERS;

export function encodePhone(digits: string): string {
  if (!/^\d{12,13}$/.test(digits)) throw new Error("Use DDI + DDD + número, só dígitos.");
  return [...digits]
    .reverse()
    .map((digit, i) => String.fromCharCode(A + ((Number(digit) + shift(i)) % LETTERS)))
    .join("");
}

export function decodePhone(payload: string): string {
  return [...payload]
    .map((letter, i) => (letter.charCodeAt(0) - A - shift(i) + LETTERS * 2) % LETTERS)
    .reverse()
    .join("");
}

/** Formato brasileiro, a partir de DDI + DDD + número. */
export function formatPhone(digits: string): string {
  const local = digits.slice(4);
  return `+${digits.slice(0, 2)} ${digits.slice(2, 4)} ${local.slice(0, -4)}-${local.slice(-4)}`;
}
