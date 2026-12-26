"use client";

import { lazy, Suspense, useEffect, useState } from "react";
import { Icon } from "@/components/icon";
import type { TerminalData } from "@/lib/terminal-data";
import type { TerminalText } from "./commands";

const loadDialog = () => import("./terminal-dialog");
const TerminalDialog = lazy(loadDialog);

export function TerminalButton({ data, text, hint }: { data: TerminalData; text: TerminalText; hint: string }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== "k" || !(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
      event.preventDefault();
      setOpen((current) => !current);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-keyshortcuts="Control+K Meta+K"
        onClick={() => setOpen(true)}
        onPointerEnter={loadDialog}
        onFocus={loadDialog}
        className="quiet-button min-h-11 px-3.5 text-control max-lg:w-11 max-lg:justify-center max-lg:px-0"
      >
        <Icon name="terminal" className="size-6 lg:hidden" />
        <span className="max-lg:sr-only">{text.open}</span>
        <kbd className="hidden font-mono text-label text-mute lg:inline">Ctrl K</kbd>
      </button>
      {open && (
        <Suspense fallback={null}>
          <TerminalDialog data={data} text={text} hint={hint} onClose={() => setOpen(false)} />
        </Suspense>
      )}
    </>
  );
}
