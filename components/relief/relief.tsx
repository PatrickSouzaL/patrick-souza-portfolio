"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { TURN } from "@/lib/ambient";
import { FINE, STILL, useMedia } from "@/lib/use-media";
import { savesData, whenIdle } from "@/lib/when-idle";
import type { ReliefEngine } from "./engine";

/** O fechamento pede um pulso ao relevo quando o e-mail é copiado ou o ponteiro chega a um botão. */
export const PULSE = "relevo:pulso";

/** Economia de dados ou máquina muito modesta: fica o pôster. */
const worthIt = () => !savesData() && navigator.hardwareConcurrency > 2;

/**
 * Uma cena para a página inteira. A abertura e o fechamento nunca estão na tela juntos, então quem aparece fica com
 * ela: não há segundo contexto de vídeo para criar no meio da rolagem. `leave` devolve o pôster a quem a perdeu.
 */
const scene: { engine: ReliefEngine | null; leave: (() => void) | null; failed: boolean } = { engine: null, leave: null, failed: false };

function dropScene(failed = false) {
  scene.engine?.destroy();
  scene.leave?.();
  Object.assign(scene, { engine: null, leave: null, failed: scene.failed || failed });
}

/**
 * O campo de pinos. O pôster vem no HTML; a cena entra por cima dele depois que a página assenta, e só roda
 * enquanto está na tela, com a aba visível. `arc` diz se ela abre a página ou a encerra.
 */
export function Relief({ arc, children }: { arc: "sai" | "chega"; children: ReactNode }) {
  const frame = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const still = useMedia(STILL, true);
  const wide = useMedia("(min-width: 48rem)", true);
  const [live, setLive] = useState(false);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    const box = frame.current;
    const host = stage.current;
    if (still || !box || !host || !worthIt()) return;
    const ended = new AbortController();
    const ambient = box.closest<HTMLElement>("[data-ambient]");
    let onScreen = false;
    let mine = false;

    const sync = () => {
      const on = onScreen && !document.hidden;
      if (mine) {
        scene.engine?.run(on);
        scene.engine?.waves(on && ambient?.dataset.live === "sim");
      }
      setRunning(mine && on);
    };
    const leave = () => {
      mine = false;
      setLive(false);
      setRunning(false);
    };
    const take = async () => {
      const { createRelief, scenes } = await import("./engine");
      if (ended.signal.aborted || !onScreen || mine || scene.failed) return;
      const first = !scene.engine;
      scene.engine ??= createRelief({ ...scenes[wide ? "wide" : "phone"], touch: !matchMedia(FINE).matches, onLost: () => dropScene(true) });
      if (!scene.engine) return dropScene(true);
      scene.leave?.();
      scene.leave = leave;
      mine = true;
      scene.engine.place({
        host,
        arc,
        // No fim da página do celular, o verde da tela já é o botão principal: o cume espera a cópia do e-mail ou um toque.
        lit: wide || arc === "sai",
        onReady: () => {
          setLive(true);
          if (first && arc === "sai") scene.engine?.pulse();
        },
      });
      sync();
    };

    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry?.isIntersecting ?? false;
      if (onScreen && !mine) {
        if (scene.engine) void take();
        else whenIdle(take, ended.signal);
      }
      sync();
    });
    observer.observe(box);
    ambient?.addEventListener(TURN, sync, { signal: ended.signal });
    document.addEventListener("visibilitychange", sync, { signal: ended.signal });
    document.addEventListener(PULSE, () => mine && scene.engine?.pulse(), { signal: ended.signal });
    return () => {
      ended.abort();
      observer.disconnect();
      if (mine) dropScene();
    };
  }, [still, wide, arc]);

  return (
    <div ref={frame} aria-hidden="true" data-arc={arc} data-relief={live ? "live" : "poster"} data-running={running} className="relief">
      {children}
      <div ref={stage} className={`absolute inset-0 transition-opacity duration-(--t-reveal) ease-out ${live ? "opacity-100" : "opacity-0"}`} />
    </div>
  );
}
