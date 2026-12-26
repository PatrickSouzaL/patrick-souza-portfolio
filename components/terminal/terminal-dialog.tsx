"use client";

import Link from "next/link";
import { type FormEvent, type KeyboardEvent, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ExternalLink } from "@/components/external-link";
import type { TerminalData, TerminalLine } from "@/lib/terminal-data";
import { commandsIn, MAX_INPUT, run, type TerminalText } from "./commands";

interface Entry {
  id: number;
  input: string;
  lines: readonly TerminalLine[];
}

const MAX_ENTRIES = 40;

interface TerminalDialogProps {
  data: TerminalData;
  text: TerminalText;
  /** Dito em todo link que sai do portfólio. */
  hint: string;
  onClose: () => void;
}

export default function TerminalDialog({ data, text, hint, onClose }: TerminalDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState("");
  const [entries, setEntries] = useState<Entry[]>([]);
  const [recall, setRecall] = useState(0);

  // O navegador devolve o foco à origem no `close()`, desde que o diálogo ainda esteja na página.
  // Por isso a limpeza é de layout, que roda antes da remoção.
  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    field.current?.focus();
    return () => element?.close();
  }, []);

  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [entries]);

  function execute(input: string) {
    setValue("");
    setRecall(0);
    if (!input.trim()) return;
    const result = run(input, data, text);
    if (result.kind === "clear") return setEntries([]);
    setEntries((current) => [
      ...current.slice(1 - MAX_ENTRIES),
      { id: (current.at(-1)?.id ?? 0) + 1, input: input.trim(), lines: result.lines },
    ]);
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    execute(value);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    const next = Math.min(Math.max(recall + (event.key === "ArrowUp" ? 1 : -1), 0), entries.length);
    setRecall(next);
    setValue(next === 0 ? "" : (entries.at(-next)?.input ?? ""));
  }

  return (
    <dialog
      ref={dialog}
      className="terminal"
      aria-label={text.label}
      onClose={() => !dialog.current?.open && onClose()}
      onClick={(event) => event.target === event.currentTarget && onClose()}
    >
      <div className="flex max-h-[72vh] flex-col">
        <div className="flex items-center justify-between border-b border-ink/10 py-2 pr-2 pl-5 font-sans text-note">
          <p className="text-soft">{text.safe}</p>
          <button type="button" onClick={onClose} className="tap shrink-0 cursor-pointer px-3 text-link text-control">
            {text.close}
          </button>
        </div>
        <div ref={log} role="log" aria-label={text.output} tabIndex={0} className="min-h-40 flex-1 overflow-y-auto px-5 py-4 text-code">
          {entries.length === 0 && <p className="text-soft">{text.start}</p>}
          {entries.map((entry) => (
            <div key={entry.id} className="mb-4">
              <p className="font-semibold">
                <span className="text-mute" aria-hidden="true">
                  &gt;{" "}
                </span>
                {entry.input}
              </p>
              {entry.lines.map((line) => (
                <p key={line.text} className="break-words whitespace-pre-wrap text-soft">
                  <OutputLine line={line} hint={hint} onNavigate={onClose} />
                </p>
              ))}
            </div>
          ))}
        </div>
        <form onSubmit={onSubmit} className="flex items-center gap-3 border-t border-ink/10 px-5">
          <span className="text-mute" aria-hidden="true">
            &gt;
          </span>
          <input
            ref={field}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            onKeyDown={onKeyDown}
            maxLength={MAX_INPUT}
            aria-label={text.input}
            autoCapitalize="none"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            className="h-12 w-full bg-transparent text-base outline-none"
          />
        </form>
        <ul className="flex flex-wrap gap-x-1 border-t border-ink/10 px-2 py-1.5 text-code">
          {commandsIn(text).map((id) => (
            <li key={id}>
              <button
                type="button"
                title={text.hints[id]}
                onClick={() => {
                  execute(id);
                  field.current?.focus();
                }}
                className="tap cursor-pointer justify-center px-3 text-link"
              >
                {id}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </dialog>
  );
}

function OutputLine({ line, hint, onNavigate }: { line: TerminalLine; hint: string; onNavigate: () => void }) {
  if (!line.href) return line.text;
  if (line.href.startsWith("/")) {
    return (
      <Link href={line.href} onClick={onNavigate} className="text-link">
        {line.text}
      </Link>
    );
  }
  return (
    <ExternalLink href={line.href} hint={hint} className="text-link">
      {line.text}
    </ExternalLink>
  );
}
