"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Icon } from "@/components/icon";
import type { Ui } from "@/content/dictionary";
import { followDevice, hasSensor, needSensor, onSensor, releaseDevice, sensorState } from "@/lib/sensor";
import { notice } from "@/lib/system";
import { STILL, useMedia } from "@/lib/use-media";

/** Só aparelho de toque tem mão para inclinar. */
const HELD = "(hover: none) and (pointer: coarse)";

/**
 * Deixa a inclinação do aparelho mover a cena. Só existe onde ela mostra o que a tela parada não mostra: a nuvem, em que
 * uma zona aparece atrás da outra, o grafo da stack e o relevo do contato. O sensor nunca é lido sem este toque, e no
 * iPhone o sistema ainda pede a confirmação. Ligado em uma cena, vale para as outras. Quem não liga não perde nada: a
 * rolagem move as três.
 */
export function TiltSwitch({ text, className = "" }: { text: Ui["system"]["tilt"]; className?: string }) {
  const held = useMedia(HELD);
  const still = useMedia(STILL, true);
  const state = useSyncExternalStore(onSensor, sensorState, () => "off");
  const [said, setSaid] = useState("");
  const useful = held && !still && hasSensor();

  useEffect(() => (useful ? needSensor() : undefined), [useful]);
  if (!useful) return null;

  async function toggle() {
    if (state === "on") {
      releaseDevice();
      setSaid("");
      return;
    }
    const result = (await followDevice()) ? text.on : text.none;
    setSaid(result);
    notice(result);
  }

  return (
    <>
      {state !== "none" && (
        <button type="button" aria-pressed={state === "on"} onClick={toggle} className={`tilt-switch quiet-button ${className}`}>
          <Icon name="tilt" className="size-5" />
          <span className="sr-only">{text.label}</span>
        </button>
      )}
      <p role="status" className="sr-only">
        {said}
      </p>
    </>
  );
}
