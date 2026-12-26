"use client";

import { useId, useState } from "react";
import type { Dictionary, Ui } from "@/content/dictionary";
import { fill } from "@/lib/fill";
import { formatCents } from "@/lib/format";
import type { Locale } from "@/lib/locale";
import { reimbursementCents } from "@/lib/reimbursement";

type Vehicle = keyof Dictionary["forge"]["rates"];

const vehicles: readonly Vehicle[] = ["moto", "carro"];

const field = "mt-2 h-12 w-full rounded-sm border border-ink/36 bg-obsidian-950 px-4 font-mono text-base text-ink tabular-nums";

/** Simulação local: mostra por que forjar o valor no navegador não muda o que é gravado. */
export function ForgeDemo({ forge, text, locale }: { forge: Dictionary["forge"]; text: Ui["forge"]; locale: Locale }) {
  const group = useId();
  const [vehicle, setVehicle] = useState<Vehicle>("moto");
  const [km, setKm] = useState("8.7");
  const [forged, setForged] = useState("500");

  const distance = Math.min(Math.max(Number(km) || 0, 0), 9999);
  const claimed = Math.round(Math.min(Math.max(Number(forged) || 0, 0), 999999) * 100);
  const recorded = reimbursementCents(distance, forge.rates[vehicle]);

  return (
    <figure className="panel p-5 sm:p-8">
      <div className="grid gap-8 lg:grid-cols-[7fr_5fr] lg:gap-12">
        <div>
          <fieldset>
            <legend className="text-note text-soft">{text.vehicle}</legend>
            <div className="mt-2 flex gap-2">
              {vehicles.map((id) => (
                <label
                  key={id}
                  className="flex min-h-12 flex-1 cursor-pointer items-center gap-3 rounded-sm border border-ink/36 px-4 has-checked:border-ink"
                >
                  <input
                    type="radio"
                    name={group}
                    checked={vehicle === id}
                    onChange={() => setVehicle(id)}
                    className="accent-ink"
                  />
                  <span>
                    {text[id]} <span className="text-soft">{formatCents(forge.rates[id], locale)}/km</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="mt-6 grid gap-6 sm:grid-cols-2">
            <label className="text-note text-soft">
              {text.distance}
              <input type="number" inputMode="decimal" min={0} max={9999} step={0.1} value={km} onChange={(event) => setKm(event.target.value)} className={field} />
            </label>
            <label className="text-note text-soft">
              {text.claimed}
              <input type="number" inputMode="decimal" min={0} max={999999} step={0.01} value={forged} onChange={(event) => setForged(event.target.value)} className={field} />
            </label>
          </div>
        </div>
        <output className="block self-end" aria-live="polite">
          <span className="block text-note text-soft">{text.recorded}</span>
          <span className="mt-1 block font-mono text-3xl font-bold tracking-tight tabular-nums sm:text-4xl">{formatCents(recorded, locale)}</span>
          <span className="mt-3 block">
            {claimed === recorded ? text.same : fill(text.ignored, { value: formatCents(claimed, locale) })}
          </span>
        </output>
      </div>
      <figcaption className="mt-8 border-t border-ink/12 pt-5 text-note text-soft">
        <p className="prose-line">{forge.note}</p>
      </figcaption>
    </figure>
  );
}
