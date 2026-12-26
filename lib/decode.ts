import { onFrame } from "./frame";
import { isStill } from "./motion";

const LETTERS = "abcdefghijklmnopqrstuvwxyz";
/** Trocas por segundo: acima disso vira borrão. */
const RATE = 1000 / 26;
/** Quantas letras estão sendo procuradas ao mesmo tempo. As outras já se leem: parado no meio, o rótulo continua legível. */
const WINDOW = 3;

/**
 * Decodifica um rótulo curto no lugar: a leitura corre da esquerda para a direita e só embaralha as letras por onde está
 * passando. Número nunca muda, porque número errado é informação errada. Troca só o conteúdo do nó de texto, que continua
 * sendo o do React, e termina sempre no texto da página.
 */
export function decode(node: Element, duration = 280) {
  const target = node.firstChild;
  const text = target?.nodeValue;
  if (!target || !text || isStill()) return;
  const signs = [...text];
  let start = 0;
  let painted = 0;
  const release = onFrame((now) => {
    start ||= now;
    const progress = (now - start) / duration;
    if (progress >= 1) {
      target.nodeValue = text;
      return release();
    }
    if (now - painted < RATE) return;
    painted = now;
    const head = progress * (signs.length + WINDOW);
    target.nodeValue = signs
      .map((sign, index) => (index < head && index >= head - WINDOW && /\p{L}/u.test(sign) ? LETTERS[Math.floor(Math.random() * LETTERS.length)] : sign))
      .join("");
  });
}
