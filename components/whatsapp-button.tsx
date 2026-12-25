"use client";

import { useState } from "react";
import type { Ui } from "@/content/dictionary";
import { decodePhone, formatPhone } from "@/lib/phone";

/** O número só existe na página depois do clique. Antes disso, o HTML e o código têm a forma embaralhada. */
export function WhatsAppButton({ payload, text }: { payload: string; text: Ui["contact"] }) {
  const [digits, setDigits] = useState<string | null>(null);

  function reveal() {
    const number = decodePhone(payload);
    setDigits(number);
    window.open(`https://wa.me/${number}`, "_blank", "noopener,noreferrer");
  }

  return (
    <div aria-live="polite">
      {digits ? (
        <a href={`https://wa.me/${digits}`} target="_blank" rel="noopener noreferrer" className="quiet-button w-full justify-between gap-2 bg-surface px-4 max-sm:min-h-12 max-sm:text-base sm:px-6">
          WhatsApp <span className="font-mono text-base">{formatPhone(digits)}</span>
        </a>
      ) : (
        <button type="button" onClick={reveal} className="quiet-button w-full justify-between gap-2 bg-surface px-4 max-sm:min-h-12 max-sm:text-base sm:px-6">
          {text.whatsapp} <span className="text-base text-mute">{text.reveal}</span>
        </button>
      )}
    </div>
  );
}
