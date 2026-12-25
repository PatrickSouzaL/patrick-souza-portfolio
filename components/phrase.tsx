import { Fragment, type ReactNode } from "react";

/**
 * Frase com partes formatadas no meio. A ordem das palavras muda de um idioma para o outro, então quem decide onde
 * cada parte entra é o texto: `<Phrase text="Relatório de {host}" parts={{ host: <b>PC01</b> }} />`.
 */
export function Phrase({ text, parts }: { text: string; parts: Record<string, ReactNode> }) {
  return text.split(/\{(\w+)\}/).map((piece, index) => <Fragment key={index}>{index % 2 === 1 ? parts[piece] : piece}</Fragment>);
}
