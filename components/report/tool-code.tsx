import Link from "next/link";
import { CodeBlock } from "@/components/code-block";
import type { Dictionary } from "@/content/dictionary";
import { localPath } from "@/lib/locale";

/** A aba de código. Fica no servidor: o realce é feito no build e não pesa no navegador. */
export function ToolCode({ t }: { t: Dictionary }) {
  const { tool } = t.lab;
  return (
    <div>
      <p className="prose-line mb-5 text-soft">{tool.codeNote}</p>
      <CodeBlock t={t} file={tool.file} title={tool.fileTitle} />
      <Link href={localPath(t.locale, "/lab")} className="text-link tap mt-3">
        {t.ui.report.toLab}
      </Link>
    </div>
  );
}
