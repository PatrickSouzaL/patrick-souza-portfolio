import { readFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { codeToTokens, createCssVariablesTheme } from "shiki";
import type { Dictionary } from "@/content/dictionary";
import type { LabSnippet } from "@/content/schema";
import { fill } from "@/lib/fill";
import { CopyButton } from "./copy-button";

const PREFIX = "--tok-";
const theme = createCssVariablesTheme({ name: "tokens", variablePrefix: PREFIX, fontStyle: false });

/** `var(--tok-token-keyword)` vira a classe `tok-keyword`: sem estilo inline e sem HTML injetado. */
const className = (color?: string) => color?.match(/--tok-token-([\w-]+)/)?.[1]?.replace(/^/, "tok-");

/** Realce feito no build, a partir de arquivo do repositório. */
export async function CodeBlock({ t, file, title }: { t: Dictionary; file: LabSnippet["file"]; title: string }) {
  const source = (await readFile(join(process.cwd(), "content/lab", file), "utf8")).replace(/^\uFEFF/, "").trimEnd();
  const { tokens } = await codeToTokens(source, { lang: "powershell", theme });

  return (
    <figure className="panel min-w-0">
      <figcaption className="flex items-center justify-between gap-4 border-b border-ink/10 pl-5 text-note text-soft">
        <span className="truncate font-mono text-code">{basename(file)}</span>
        <CopyButton value={source} text={t.ui.copy} />
      </figcaption>
      <pre tabIndex={0} role="region" aria-label={fill(t.ui.code, { title })} className="code overflow-x-auto px-4 py-5 text-code leading-[1.65]">
        <code>
          {tokens.map((line, row) => (
            <span key={row} className="code-line">
              {line.map((token) => (
                <span key={token.offset} className={className(token.color)}>
                  {token.content}
                </span>
              ))}
            </span>
          ))}
        </code>
      </pre>
    </figure>
  );
}
