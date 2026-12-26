"use client";

import { useEffect, useRef, useState } from "react";
import type { Ui } from "@/content/dictionary";
import { decodePhone, formatPhone } from "@/lib/phone";
import { ExternalLink } from "./external-link";
import { Icon } from "./icon";

const button = "quiet-button w-full justify-between gap-2 bg-surface px-4 sm:px-5";

/**
 * O número só existe na página depois do clique. Antes disso, o HTML e o código têm a forma embaralhada. O primeiro clique
 * mostra, e o segundo, no número, abre a conversa em outra aba: nada sai do portfólio sem a pessoa pedir.
 */
export function WhatsAppButton({ payload, text, hint }: { payload: string; text: Ui["contact"]; hint: string }) {
  const [digits, setDigits] = useState<string | null>(null);
  const link = useRef<HTMLAnchorElement>(null);

  // O botão sai e o link entra no lugar dele: o foco vai junto, e o Enter seguinte já abre a conversa.
  useEffect(() => {
    if (digits) link.current?.focus({ preventScroll: true });
  }, [digits]);

  return (
    <div aria-live="polite">
      {digits ? (
        <ExternalLink ref={link} href={`https://wa.me/${digits}`} hint={hint} className={button}>
          <span>
            WhatsApp <span className="ml-1.5 font-mono whitespace-nowrap">{formatPhone(digits)}</span>
          </span>
          <Icon name="external" />
        </ExternalLink>
      ) : (
        <button type="button" onClick={() => setDigits(decodePhone(payload))} className={button}>
          {text.whatsapp} <span className="text-note text-mute">{text.reveal}</span>
        </button>
      )}
    </div>
  );
}
