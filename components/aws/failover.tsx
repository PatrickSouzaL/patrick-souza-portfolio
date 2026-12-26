"use client";

import { type CSSProperties, useRef, useState } from "react";
import { Icon } from "@/components/icon";
import { FrameStill, spotOf } from "@/components/system/frame-still";
import { Spots } from "@/components/system/spots";
import { TiltSwitch } from "@/components/system/tilt-switch";
import type { Failover as FailoverData, Ui } from "@/content/dictionary";
import { fill } from "@/lib/fill";
import { isStill, Sequence } from "@/lib/motion";
import { notice, signal } from "@/lib/system";
import { cloudPoints } from "./points";

const NONE = -1;
/** Lugar do portão da internet em `cloudPoints`. */
const GATEWAY = 2;
/** Quando cada acontecimento entra no registro, em milissegundos. O primeiro é o próprio clique. */
const TIMES = [0, 1100, 2500, 4000, 5400];
/** Com este acontecimento a zona que ficou passa a receber tudo. */
const REROUTED = 1;

/**
 * A arquitetura em 3D é o próprio fundo vivo: uma VPC com duas zonas de disponibilidade. Derrubar uma delas faz a zona
 * desabar na cena, e o registro conta, na ordem, o que a AWS faria. É simulação de estudo, e o texto diz isso.
 */
export default function Failover({ data, tilt }: { data: FailoverData; tilt: Ui["system"]["tilt"] }) {
  const { zones, parts } = data;
  const sequence = useRef(new Sequence());
  const [down, setDown] = useState(NONE);
  const [step, setStep] = useState(NONE);

  function drop(zone: number) {
    const run = sequence.current;
    run.stop();
    setDown(zone);
    signal("zone", zone);
    notice(fill(data.noticeDown, { zone: zones[zone]! }));
    if (isStill()) return setStep(TIMES.length - 1);
    TIMES.forEach((at, index) => (at === 0 ? setStep(index) : run.after(at, () => setStep(index))));
    run.after(TIMES.at(-1)!, () => notice(data.noticeUp));
  }

  function restore() {
    sequence.current.stop();
    setDown(NONE);
    setStep(NONE);
    signal("zone", NONE);
    notice(data.noticeUp);
  }

  const shareOf = (zone: number) => (down === NONE || (zone !== down && step < REROUTED) ? 50 : zone === down ? 0 : 100);
  const label = (zone: number) => (zone === down ? data.off : fill(data.traffic, { share: `${shareOf(zone)}%` }));
  const names = { down: zones[Math.max(down, 0)]!, up: zones[down === 0 ? 1 : 0]! };
  /** Na ordem de `cloudPoints`. No celular ficam só as zonas e o portão: os outros não caberiam. O portão se lê por baixo. */
  const tags = [
    ...zones.map((name, zone) => ({
      text: (
        <>
          <b>{name}</b> <span data-wide="">{label(zone)}</span>
        </>
      ),
      off: zone === down,
      wide: false,
    })),
    { text: parts.gateway, off: false, wide: false },
    { text: parts.vpc, off: false, wide: true },
    { text: parts.publicNet, off: false, wide: true },
    { text: parts.privateNet, off: false, wide: true },
    { text: parts.database, off: down === 0, wide: true },
    { text: down === 0 && step >= 2 ? parts.database : parts.standby, off: down === 1, wide: true },
  ].map(({ text, off, wide }, index) => (
    <span key={index} data-wide={wide ? "" : undefined} data-under={index === GATEWAY ? "" : undefined} data-state={off ? "fora" : undefined} className="spot" style={spotOf("aws", index)}>
      {text}
    </span>
  ));

  return (
    <div data-lead="" className="cloud-stage">
      <div data-quiet="" className="cloud-panel">
        <div className="flex items-center justify-between gap-3">
          <h3 className="display-3">{data.title}</h3>
          <TiltSwitch text={tilt} />
        </div>
        <p className="mt-1.5 text-note text-mute">{data.note}</p>

        <ul className="zones">
          {zones.map((name, zone) => (
            <li key={name} data-state={zone === down ? "fora" : down !== NONE && step >= REROUTED ? "tudo" : "metade"}>
              <p className="text-base leading-snug font-semibold">{name}</p>
              <p className="zone-load">{label(zone)}</p>
              <span aria-hidden="true" className="zone-bar" style={{ "--share": shareOf(zone) / 100 } as CSSProperties} />
            </li>
          ))}
        </ul>

        <div className="grid grid-cols-2 gap-3">
          {zones.map((name, zone) => (
            <button
              key={name}
              type="button"
              disabled={down !== NONE && zone !== down}
              onClick={() => (zone === down ? restore() : drop(zone))}
              className="quiet-button gap-1.5 px-2 py-1 font-semibold text-balance max-lg:justify-center max-lg:text-control min-[84rem]:text-nowrap"
            >
              <Icon name={zone === down ? "replay" : "power"} className="size-4.5" /> {zone === down ? data.restore : fill(data.drop, { zone: name })}
            </button>
          ))}
        </div>

        <ol aria-live="polite" className="cloud-log">
          {step === NONE ? (
            <li className="text-soft">{data.steady}</li>
          ) : (
            data.events.slice(0, step + 1).map((event, index) => (
              <li key={event} data-tone={index === 0 ? "bad" : index === data.events.length - 1 ? "good" : undefined}>
                <Icon name={index === 0 ? "alert" : index === data.events.length - 1 ? "check" : "arrow"} className="mt-0.5 size-5" />
                {fill(event, names)}
              </li>
            ))
          )}
        </ol>
      </div>

      <div aria-hidden="true" data-anchor="" className="cloud-view">
        <FrameStill name="aws" state={["-a", "-b"][down]}>
          {tags}
        </FrameStill>
      </div>
      <Spots scene="aws" points={cloudPoints}>
        {tags}
      </Spots>
    </div>
  );
}
