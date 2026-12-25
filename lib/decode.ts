import { onFrame } from "./frame";
import { isStill } from "./motion";

const DIGITS = "0123456789";
const LETTERS = "abcdefghijklmnopqrstuvwxyz";
/** Trocas por segundo: acima disso vira borrão. */
const RATE = 1000 / 26;

/**
 * Decodifica um texto curto no lugar: os sinais passam rápido e param um a um, da esquerda para a direita. Troca só o
 * conteúdo do nó de texto, que continua sendo o do React, e termina sempre no texto da página.
 */
export function decode(node: Element, duration = 620) {
  const target = node.firstChild;
  const text = target?.nodeValue;
  if (!target || !text || isStill()) return;
  let start = 0;
  let painted = 0;
  const release = onFrame((now) => {
    start ||= now;
    const progress = (now - start) / duration;
    if (progress < 1 && now - painted < RATE) return;
    painted = now;
    const solved = Math.floor(progress * (text.length + 1));
    target.nodeValue =
      progress >= 1
        ? text
        : [...text]
            .map((sign, index) => {
              if (index < solved || !/[\p{L}\d]/u.test(sign)) return sign;
              const set = /\d/.test(sign) ? DIGITS : LETTERS;
              return set[Math.floor(Math.random() * set.length)];
            })
            .join("");
    if (progress >= 1) release();
  });
}
