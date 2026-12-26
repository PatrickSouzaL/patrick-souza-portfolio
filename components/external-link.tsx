import type { AnchorHTMLAttributes, Ref } from "react";

interface ExternalLinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  /** O aviso de quem ouve a página, em `ui.newTab`: a aba nova não pode ser surpresa. */
  hint: string;
  ref?: Ref<HTMLAnchorElement>;
}

/** Todo link que sai do portfólio passa por aqui: abre em outra aba, e a página continua onde a pessoa estava. */
export function ExternalLink({ hint, children, "aria-label": label, ...props }: ExternalLinkProps) {
  return (
    <a {...props} target="_blank" rel="noopener noreferrer" aria-label={label && `${label} (${hint})`}>
      {children}
      {!label && <span className="sr-only"> ({hint})</span>}
    </a>
  );
}
