import { type ReactNode, useRef } from "react";
import { Fold } from "@/components/fold";
import { Icon, type IconName } from "@/components/icon";
import { Phrase } from "@/components/phrase";
import { Ticks } from "@/components/ticks";
import type { ReportData, Ui } from "@/content/dictionary";
import type { Status } from "@/content/disk-report";
import { useScene } from "@/lib/ambient";
import { fill } from "@/lib/fill";
import { formatCount, formatGb } from "@/lib/format";
import type { Locale } from "@/lib/locale";
import { useSignature } from "@/lib/use-signature";
import { Drift } from "./drift";
import { FolderMap } from "./folder-map";

export interface ReportProps {
  report: ReportData;
  text: Ui["report"];
  locale: Locale;
}

const icons: Record<Status, IconName> = { ok: "check", atencao: "alert", info: "info" };
const tones: Record<Status, string> = { ok: "text-accent", atencao: "text-amber", info: "text-soft" };

function StatusLabel({ status, children }: { status: Status; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1.5 font-semibold ${tones[status]}`}>
      <Icon name={icons[status]} />
      {children}
    </span>
  );
}

interface Kpi {
  icon: IconName;
  label: string;
  value: ReactNode;
  note: ReactNode;
}

/** Só a contagem de arquivos e pastas oscila: os outros valores entram em somas e nas recomendações. */
function kpis({ report: { disk }, text, locale }: ReportProps): readonly Kpi[] {
  const count = (value: number) => formatCount(value, locale);
  return [
    { icon: "disk", label: text.local, value: formatGb(disk.localGb, locale), note: fill(text.localNote, { total: formatGb(disk.totalGb, locale) }) },
    { icon: "cloud", label: text.cloud, value: formatGb(disk.cloudGb, locale), note: text.cloudNote },
    {
      icon: "files",
      label: text.files,
      value: <Drift value={disk.files} spread={14} step={5} every={1300} format={count} />,
      note: <Phrase text={text.filesNote} parts={{ count: <Drift value={disk.folders} spread={3} step={2} every={3100} format={count} /> }} />,
    },
    { icon: "sweep", label: text.clean, value: formatGb(disk.cleanableGb, locale), note: text.cleanNote },
  ];
}

const celsius = (value: number) => `${value} °C`;

/** O disco inteiro em uma faixa. Ao entrar na tela, a leitura passa uma vez e revela o que está ocupado. */
function SectorStrip({ report: { disk }, text, locale }: ReportProps) {
  const root = useRef<HTMLDivElement>(null);
  useSignature(root, { margin: 20 });
  const sizes = [disk.localGb, disk.usedGb - disk.localGb, disk.freeGb];
  const sectors = text.sectors.map((label, index) => ({ label, gb: sizes[index]! }));
  return (
    <div ref={root}>
      <div aria-hidden="true" className="sectors">
        {sectors.map((sector) => (
          <span key={sector.label} style={{ width: `${(sector.gb / disk.totalGb) * 100}%` }} />
        ))}
        <span className="scan" />
      </div>
      <ul className="mt-2.5 flex justify-between gap-x-3 text-base text-soft sm:justify-start sm:gap-x-8">
        {sectors.map((sector, index) => (
          <li key={sector.label} className="sm:flex sm:items-baseline sm:gap-2">
            <span className="flex items-center gap-2">
              <span aria-hidden="true" data-part={index} className="sector-key" /> {sector.label}
            </span>
            <span className="font-mono text-code whitespace-nowrap text-ink">{formatGb(sector.gb, locale)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Hardware({ report: { hardware, slots }, text }: ReportProps) {
  const root = useRef<HTMLDivElement>(null);
  useSignature(root);
  return (
    <section className="panel p-4 sm:p-6">
      <h3 className="display-3 mb-3 lg:mb-5">{text.hardware}</h3>
      <div ref={root} className="grid grid-cols-1 gap-x-10 gap-y-5 md:grid-cols-2">
        {hardware.map((item) => {
          const [lead, ...others] = item.readings;
          return (
            <div key={item.name}>
              <div className="flex flex-wrap items-center justify-between gap-x-4">
                <h4 className="font-semibold">{item.name}</h4>
                <StatusLabel status={item.status}>{item.verdict}</StatusLabel>
              </div>
              <dl className="mt-1.5 flex items-baseline justify-between gap-4 lg:mt-3">
                <dt className="text-soft">{lead.label}</dt>
                <dd className="font-mono text-[1.75rem] leading-none font-bold tracking-tight">{lead.value}</dd>
              </dl>
              <Ticks share={lead.share} tone={item.status === "ok" ? "accent" : "alerta"} className="mt-2 lg:mt-2.5" />
              <dl className="mt-3 grid grid-cols-[auto_auto_auto] gap-x-2.5 lg:mt-4">
                {others.map((reading) => (
                  <div key={reading.label} className="flex flex-col justify-between border-t border-ink/11 pt-2">
                    <dt className="text-base leading-snug text-mute">{reading.label}</dt>
                    <dd className="mt-0.5 font-mono text-code font-bold whitespace-nowrap">
                      {reading.celsius ? <Drift value={reading.celsius} spread={1} every={2300} format={celsius} /> : reading.value}
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="mt-2 text-base leading-normal text-mute lg:mt-3">{item.source}.</p>
            </div>
          );
        })}
      </div>
      <h4 className="mt-4 font-semibold lg:mt-6">{text.slots}</h4>
      <ul className="mt-2 grid grid-cols-2 gap-x-4 md:gap-x-10 lg:mt-3">
        {slots.map((slot) => (
          <li key={slot.name}>
            <div aria-hidden="true" data-empty={!slot.content} className="dimm">
              {slot.content && Array.from({ length: 8 }, (_, chip) => <span key={chip} />)}
            </div>
            <p className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-4 text-base">
              <span className="font-mono text-code text-mute">{slot.name}</span>
              <span className={slot.content ? "font-semibold" : "text-mute"}>{slot.content ?? text.free}</span>
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Valor que a máquina informou, como ele é. */
const Raw = ({ children }: { children: string }) => <span className="font-mono text-code text-ink">{children}</span>;

/** Prévia do relatório HTML da ferramenta. A máquina é fictícia; o formato e as regras são os reais. */
export function DiskReport(props: ReportProps) {
  const { report, text, locale } = props;
  const { machine, disk, advice, folders } = report;
  const telemetry = useRef<HTMLDivElement>(null);
  useScene(telemetry);
  const listed = folders.reduce((sum, folder) => sum + folder.gb, 0) + disk.cloudGb;
  return (
    <div className="space-y-3 lg:space-y-4">
      <div ref={telemetry} data-ambient="ilha" className="space-y-3 lg:space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-8 text-base text-mute">
          <p>
            <Phrase text={text.machine} parts={{ host: <Raw>{machine.host}</Raw>, user: <Raw>{machine.user}</Raw> }} />
          </p>
          <p>
            <Phrase text={text.scan} parts={{ os: machine.os, time: <Raw>{machine.scan}</Raw> }} />
          </p>
        </div>

        <div className="panel overflow-hidden">
          <dl className="grid grid-cols-2 gap-px bg-ink/11 xl:grid-cols-4">
            {kpis(props).map((kpi) => (
              <div key={kpi.label} className="flex flex-col bg-surface p-3.5 sm:p-6">
                <dt className="flex items-start gap-2 text-base leading-snug text-soft max-sm:order-2 max-sm:mt-0.5">
                  <Icon name={kpi.icon} className="mt-0.5 size-5 text-mute max-sm:hidden" /> {kpi.label}
                </dt>
                <dd className="font-mono text-[1.3125rem] leading-tight font-bold tracking-tight max-sm:order-1 sm:mt-auto sm:pt-2 sm:text-[1.75rem]">{kpi.value}</dd>
                <dd className="order-3 text-base leading-snug text-mute sm:mt-1">{kpi.note}</dd>
              </div>
            ))}
          </dl>
          <div className="border-t border-ink/11 p-3.5 sm:p-6">
            <SectorStrip {...props} />
            <p className="mt-2.5">
              <Phrase text={text.sum} parts={{ listed: <strong>{formatGb(listed, locale)}</strong>, total: formatGb(disk.totalGb, locale) }} />
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 lg:gap-4 xl:grid-cols-[7fr_5fr]">
          <Hardware {...props} />
          <div className="panel px-4 sm:px-6 lg:py-6">
            <Fold title={text.advice}>
              <ol className="space-y-4 pb-5 lg:mt-5 lg:pb-0">
                {advice.map((item) => (
                  <li key={item.rule} className="border-t border-ink/11 pt-4 lg:first:border-t-0 lg:first:pt-0">
                    <div className="flex flex-wrap items-center justify-between gap-x-4">
                      <StatusLabel status={item.status}>{item.severity}</StatusLabel>
                      <span className="font-mono text-code text-mute">{item.rule}</span>
                    </div>
                    <p className="mt-1 leading-snug font-semibold">{item.title}</p>
                    <p className="mt-1 text-base leading-normal text-soft">
                      {item.text} {item.action}
                    </p>
                  </li>
                ))}
              </ol>
            </Fold>
          </div>
        </div>
      </div>

      <section className="panel p-4 sm:p-6">
        <h3 className="display-3 mb-1.5 lg:mb-5">{text.folders}</h3>
        <FolderMap {...props} />
      </section>
    </div>
  );
}

