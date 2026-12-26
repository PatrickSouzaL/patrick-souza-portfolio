"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/icon";
import type { Ui } from "@/content/dictionary";
import { followDevice, hasSensor, releaseDevice } from "@/lib/gaze";
import { notice } from "@/lib/system";
import { STILL, useMedia } from "@/lib/use-media";

/** Só aparelho de toque tem mão para inclinar. */
const HELD = "(hover: none) and (pointer: coarse)";

/**
 * Liga o movimento do aparelho como controle da cena. O sensor nunca é lido sem este clique, e no iPhone o sistema ainda
 * pede a confirmação. Sem ele, ou se a pessoa recusar, a cena continua no vaivém sozinha: nada depende disto.
 */
export function SensorSwitch({ text }: { text: Ui["hero"]["sensor"] }) {
  const held = useMedia(HELD);
  const still = useMedia(STILL, true);
  const [state, setState] = useState<"off" | "on" | "none">("off");
  const [said, setSaid] = useState("");

  useEffect(() => releaseDevice, []);
  if (!held || still || !hasSensor()) return null;

  async function toggle() {
    if (state === "on") {
      releaseDevice();
      setState("off");
      setSaid("");
      return;
    }
    const works = await followDevice();
    const result = works ? text.on : text.none;
    setState(works ? "on" : "none");
    setSaid(result);
    notice(result);
  }

  return (
    <>
      {state !== "none" && (
        <button type="button" aria-pressed={state === "on"} onClick={toggle} className="hero-sensor quiet-button">
          <Icon name="tilt" className="size-6" />
          <span className="sr-only">{text.label}</span>
        </button>
      )}
      <p role="status" className="sr-only">
        {said}
      </p>
    </>
  );
}
