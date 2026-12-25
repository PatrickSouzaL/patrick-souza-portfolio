"use client";

import type { ReactNode } from "react";
import { Tabs } from "@/components/tabs";
import { DiskReport, type ReportProps } from "./disk-report";

/** As duas faces da ferramenta: o que ela mostra e como ela lê. O código chega pronto do build. */
export default function ReportTabs({ code, ...props }: ReportProps & { code: ReactNode }) {
  const { report, text } = props;
  return (
    <figure>
      <Tabs
        label={text.tabs}
        tabs={[
          { id: "relatorio", label: text.visual, panel: <DiskReport {...props} /> },
          { id: "codigo", label: text.code, panel: code },
        ]}
      />
      <figcaption className="prose-line mt-5 text-base text-mute">{report.note}</figcaption>
    </figure>
  );
}
