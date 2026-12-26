"use client";

import type { ReactNode } from "react";
import { Fold } from "@/components/fold";
import { Tabs } from "@/components/tabs";
import { DiskReport, type ReportProps } from "./disk-report";
import { DiskStage } from "./disk-stage";

/** O disco para explorar e, embaixo, as duas faces da ferramenta: o que ela mostra e como ela lê. O código chega pronto do build. */
export default function ReportTabs({ code, ...props }: ReportProps & { code: ReactNode }) {
  const { report, text } = props;
  return (
    <figure>
      <DiskStage {...props} />
      <Fold bare title={text.whole} className="mt-4 max-lg:border-t max-lg:border-ink/11 lg:mt-10">
        <div className="pb-5 lg:pb-0">
          <Tabs
            label={text.tabs}
            tabs={[
              { id: "relatorio", label: text.visual, panel: <DiskReport {...props} /> },
              { id: "codigo", label: text.code, panel: code },
            ]}
          />
          <figcaption data-quiet="" className="prose-line mt-4 text-control leading-normal text-mute lg:mt-5">
            {report.note}
          </figcaption>
        </div>
      </Fold>
    </figure>
  );
}
