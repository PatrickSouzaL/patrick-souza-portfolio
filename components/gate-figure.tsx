import type { Dictionary } from "@/content/dictionary";
import { fill } from "@/lib/fill";
import { ExternalLink } from "./external-link";

const COLUMNS = 21;
const PITCH = 20;
const SIZE = 15;

function Pins({ total, refusedAt, columns, label }: { total: number; refusedAt: readonly number[]; columns: number; label: string }) {
  const rows = Math.ceil(total / columns);
  return (
    <svg
      viewBox={`0 0 ${columns * PITCH - (PITCH - SIZE)} ${rows * PITCH - (PITCH - SIZE)}`}
      role="img"
      aria-label={label}
      className="h-auto w-full"
    >
      {Array.from({ length: total }, (_, index) => {
        const x = (index % columns) * PITCH;
        const y = Math.floor(index / columns) * PITCH;
        return refusedAt.includes(index + 1) ? (
          <g key={index} className="stroke-amber" strokeWidth={2} fill="none">
            <rect x={x + 1} y={y + 1} width={SIZE - 2} height={SIZE - 2} />
            <path d={`M${x + 1} ${y + SIZE - 1}L${x + SIZE - 1} ${y + 1}`} />
          </g>
        ) : (
          <rect key={index} x={x} y={y} width={SIZE} height={SIZE} className="fill-ink/32" />
        );
      })}
    </svg>
  );
}

/** Cada quadrado é um caso do conjunto de avaliação. O riscado é uma resposta que o contrato recusou. */
export function GateFigure({ t }: { t: Dictionary }) {
  const { sample, full, seniority, source } = t.gate;
  const text = t.ui.gate;
  const refused = full.refusedAt.length;
  return (
    <figure className="grid-12 items-start gap-y-7 lg:gap-y-10">
      <div data-quiet="" className="col-span-8 sm:col-span-5 lg:col-span-3">
        <Pins total={sample.total} refusedAt={[]} columns={10} label={fill(text.sampleFigure, sample)} />
        <p className="mt-3 text-base font-semibold lg:mt-4">{fill(text.sample, sample)}</p>
        <p className="text-base text-soft">{fill(text.sampleResult, sample)}</p>
      </div>
      <div data-quiet="" className="col-span-12 lg:col-span-5">
        <Pins
          total={full.total}
          refusedAt={full.refusedAt}
          columns={COLUMNS}
          label={fill(text.fullFigure, { total: full.total, refused })}
        />
        <p className="mt-3 text-base font-semibold lg:mt-4">{fill(text.full, { total: full.total })}</p>
        <p className="text-base text-soft">{fill(text.fullResult, { refused, limit: full.limit })}</p>
      </div>
      <figcaption data-quiet="" className="col-span-12 lg:col-span-4">
        <p>{fill(text.outcome, seniority)}</p>
        <ExternalLink href={source} hint={t.ui.newTab} className="text-link tap mt-1 text-control text-soft">
          {text.source}
        </ExternalLink>
      </figcaption>
    </figure>
  );
}
