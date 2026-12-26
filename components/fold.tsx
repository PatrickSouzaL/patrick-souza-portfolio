"use client";

import { type ReactNode, useId, useState } from "react";
import { useMedia } from "@/lib/use-media";
import { Icon, type IconName } from "./icon";

interface FoldProps {
  title: string;
  icon?: IconName;
  /** Nível do título, conforme o lugar da página. */
  as?: "h3" | "h4";
  /** No computador só o conteúdo aparece: o cabeçalho existe para dizer, no celular, o que há dentro. */
  bare?: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * Acordeão no celular, bloco aberto no computador. É um `<details>` de verdade: abre sem script, e a busca do
 * navegador encontra o que está fechado. No computador o CSS já mostra tudo; aqui só o estado é corrigido.
 */
export function Fold({ title, icon, as: Heading = "h3", bare = false, className = "", children }: FoldProps) {
  const id = useId();
  const wide = useMedia("(min-width: 64rem)");
  const [open, setOpen] = useState(false);

  return (
    <details open={wide || open} onToggle={(event) => !wide && setOpen(event.currentTarget.open)} className={`fold ${bare ? "fold-bare" : ""} ${className}`}>
      <summary data-quiet="" aria-expanded={wide || open} aria-controls={id} tabIndex={wide ? -1 : undefined} onClick={(event) => wide && event.preventDefault()}>
        {icon && (
          <span className="anchor">
            <Icon name={icon} />
          </span>
        )}
        <Heading className="fold-title">{title}</Heading>
        <span aria-hidden="true" className="fold-mark" />
      </summary>
      <div id={id} className="fold-body">
        {children}
      </div>
    </details>
  );
}
