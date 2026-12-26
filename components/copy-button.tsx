"use client";

import { useEffect, useState } from "react";
import type { Ui } from "@/content/dictionary";
import { Icon } from "./icon";

interface CopyButtonProps {
  /** O que vai para a área de transferência. */
  value: string;
  text: Ui["copy"];
  className?: string;
  onCopied?: () => void;
}

/** Copia e avisa. O aviso vai em uma região viva, para o leitor de tela também saber. */
export function CopyButton({ value, text, className = "", onCopied }: CopyButtonProps) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");

  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), 2000);
    return () => clearTimeout(timer);
  }, [state]);

  return (
    <button
      type="button"
      onClick={() =>
        navigator.clipboard.writeText(value).then(
          () => {
            setState("done");
            onCopied?.();
          },
          () => setState("failed"),
        )
      }
      className={`relative min-h-12 shrink-0 cursor-pointer px-4 text-control text-ink sm:px-5 ${className}`}
    >
      <span className="text-link">{state === "failed" ? text.failed : text.idle}</span>
      {/* O aviso cobre o botão em vez de alargá-lo: nada ao lado sai do lugar. */}
      <span aria-live="polite">
        {state === "done" && (
          <span className="enter absolute inset-y-0 right-0 flex items-center gap-1.5 rounded-md bg-surface px-4 font-semibold tracking-wide uppercase before:absolute before:inset-y-0 before:right-full before:w-10 before:bg-linear-to-l before:from-surface before:to-transparent sm:px-5">
            <Icon name="check" className="size-4.5 text-phosphor" />
            {text.done}
          </span>
        )}
      </span>
    </button>
  );
}
