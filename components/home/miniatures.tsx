import type { ReactNode } from "react";
import { Icon } from "@/components/icon";
import { Stamp } from "@/components/stamp";
import { Ticks } from "@/components/ticks";
import type { Dictionary } from "@/content/dictionary";
import type { Folder } from "@/content/disk-report";
import { folderBlocks, percent } from "@/lib/folder-blocks";
import { formatCents, formatGb } from "@/lib/format";

function Score({ demo, ui }: Dictionary) {
  const [job] = demo.jobs;
  return (
    <>
      <p className="font-semibold">{job.title}</p>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <p className="whitespace-nowrap">
          <span className="font-mono text-[3.5rem] leading-[0.85] font-bold tracking-tighter">{job.score}</span>
          <span className="ml-2 text-note text-mute">{ui.projects.outOf}</span>
        </p>
        <p className="flex items-center gap-1.5 pb-1 text-control font-semibold whitespace-nowrap text-accent">
          <Icon name="check" /> {demo.report.labels.altamente}
        </p>
      </div>
      <Ticks share={job.score / 100} className="mt-5" />
      <ul className="mt-5 flex flex-1 flex-col justify-between">
        {job.breakdown.slice(0, 7).map(([dimension, outcome, points]) => (
          <li key={dimension} className="flex items-center gap-3 border-t border-ink/10 py-2 text-control">
            <Icon name={outcome === "Atende" ? "check" : "dash"} className={`size-4.5 ${outcome === "Atende" ? "text-accent" : "text-mute"}`} /> {demo.dimensions[dimension]}
            <span className="ml-auto font-mono text-code font-bold">+{points}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

function Queue({ queue, locale }: Dictionary) {
  return (
    <>
      <p className="font-semibold">{queue.title}</p>
      <ul className="mt-4 flex flex-1 flex-col gap-2.5">
        {queue.items.slice(0, 5).map((item, index) => (
          <li key={item.date + item.kind} className="relative flex flex-1 items-center gap-4 rounded-md border border-ink/12 bg-raised px-4 py-3">
            <span className="min-w-0">
              <span className="block truncate font-semibold">{item.who}</span>
              <span className="block text-note text-mute">{item.kind}</span>
            </span>
            <span className="ml-auto font-mono font-bold">{formatCents(item.cents, locale)}</span>
            {index === 0 && <Stamp className="absolute top-2 right-28">{queue.stamp}</Stamp>}
          </li>
        ))}
      </ul>
    </>
  );
}

/** Só os blocos, sem controle: o mapa que responde ao toque está na seção do projeto. */
function TinyMap({ folders, labels = false, className = "" }: { folders: readonly Folder[]; labels?: boolean; className?: string }) {
  return (
    <span className={`relative block ${className}`}>
      {folderBlocks(folders).map((block, index) => (
        <span key={folders[index]!.name} style={percent(block.place)} className="absolute block p-px">
          <span className={`block size-full rounded-sm ${index === 0 ? "bg-ink/34" : index < 3 ? "bg-ink/22" : "bg-ink/14"}`}>
            {labels && index < 2 && <span className="block truncate px-3 py-2 text-note font-semibold">{folders[index]!.name}</span>}
          </span>
        </span>
      ))}
    </span>
  );
}

function Report({ report, ui, locale }: Dictionary) {
  const [ssd] = report.hardware;
  const [life] = ssd.readings;
  return (
    <>
      <p className="flex items-baseline justify-between gap-4">
        <span className="font-semibold">{ui.projects.local}</span>
        <span className="font-mono font-bold">{formatGb(report.disk.localGb, locale)}</span>
      </p>
      <TinyMap labels folders={report.folders} className="mt-4 min-h-52 flex-1" />
      <p className="mt-5 flex items-baseline justify-between gap-4">
        <span>
          {ui.projects.life} <span className="text-mute">· {ssd.verdict}</span>
        </span>
        <span className="font-mono font-bold">{life.value}</span>
      </p>
      <Ticks share={life.share} tone="accent" className="mt-3" />
    </>
  );
}

/** A prova de cada projeto em um relance, com os mesmos dados da seção dele. */
export const miniatures: Record<string, (t: Dictionary) => ReactNode> = {
  "trampo-app": Score,
  lancaqi: Queue,
  "analise-de-disco": Report,
};

const tile = "tile grid size-14 shrink-0 place-items-center rounded-md border border-ink/14 bg-surface";

/** No celular não há hover: a prova vira um selo fixo ao lado do nome. */
export const tiles: Record<string, (t: Dictionary) => ReactNode> = {
  "trampo-app": ({ demo }) => <span className={`${tile} font-mono text-[1.5rem] font-bold tracking-tighter`}>{demo.jobs[0].score}</span>,
  lancaqi: () => (
    <span className={`${tile} content-center gap-1.5 p-2.5`}>
      <span className="flex h-3 w-full items-center gap-1.5 text-accent">
        <Icon name="check" className="size-4" />
        <span className="h-1 flex-1 rounded-full bg-current" />
      </span>
      {[0, 1].map((row) => (
        <span key={row} className="flex h-2.5 w-full items-center gap-1.5">
          <span className="size-4 scale-50 rounded-full border-3 border-ink/50" />
          <span className="h-1 flex-1 rounded-full bg-ink/30" />
        </span>
      ))}
    </span>
  ),
  "analise-de-disco": ({ report }) => (
    <span className={`${tile} p-2`}>
      <TinyMap folders={report.folders} className="size-full" />
    </span>
  ),
};
