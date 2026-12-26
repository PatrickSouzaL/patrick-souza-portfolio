"use client";

import { type PointerEvent, type ReactNode, useEffect, useRef } from "react";
import { gsap } from "@/lib/gsap";
import { isStill } from "@/lib/motion";
import { signal } from "@/lib/system";
import { FINE, STILL, useMedia } from "@/lib/use-media";
import { develop } from "./develop";

/** Raio da lente aberta, em fração da largura da foto. */
const LENS = 0.3;
/** Tempo para os pinos se juntarem antes de a foto descer por cima deles. */
const HOLD = 0.75;

/**
 * A foto chega feita de pinos, no fundo vivo, e a imagem desce por cima com uma linha de luz. Depois disso ela tem
 * volume: no computador acompanha o olhar, e o mouse a desmancha em pinos por onde passa. No celular quem conduz é a
 * rolagem: ela faz a imagem descer e depois vira a foto um pouco enquanto atravessa a tela. Quem a desenha é `develop`.
 * Sem ele, a imagem faz o mesmo papel com uma lente redonda; sem a cena no ar, é a foto e pronto.
 */
export default function Portrait({ depth, children }: { depth?: string; children: ReactNode }) {
  const frame = useRef<HTMLDivElement>(null);
  const lens = useRef({ x: 0.5, y: 0.42, power: 0 });
  const busy = useRef(false);
  const still = useMedia(STILL, true);

  function paint() {
    const node = frame.current;
    if (!node) return;
    const { x, y, power } = lens.current;
    node.style.setProperty("--x", `${(x * 100).toFixed(2)}%`);
    node.style.setProperty("--y", `${(y * 100).toFixed(2)}%`);
    node.style.setProperty("--lens", `${(power * LENS * node.clientWidth).toFixed(1)}px`);
    signal("lens", { x, y, power });
  }

  useEffect(() => {
    const node = frame.current;
    const image = node?.querySelector("img");
    if (!node || !image || still) return;
    const ended = new AbortController();
    const shown = { by: 1 };
    // Quem chega com a foto já na tela não vê a entrada: ela fica no lugar, e já responde.
    const entrance = node.getBoundingClientRect().top >= innerHeight;
    const cover = () => {
      node.style.setProperty("--shown", String(shown.by));
      signal("reveal", shown.by);
    };
    const context = gsap.context(() => {
      node.dataset.armed = "";
      if (!entrance) return cover();
      shown.by = 0;
      cover();
      if (!matchMedia(FINE).matches) {
        const scrollTrigger = { trigger: node, start: "center 98%", end: "center 64%", scrub: true, onRefresh: cover };
        gsap.to(shown, { by: 1, ease: "none", onUpdate: cover, scrollTrigger });
        return;
      }
      busy.current = true;
      gsap
        .timeline({ scrollTrigger: { trigger: node, start: "center 78%", end: "bottom top", toggleActions: "play none none reset", onLeaveBack: () => (busy.current = true) } })
        .fromTo(shown, { by: 0 }, { by: 1, duration: 1.9, ease: "power2.inOut", onUpdate: cover }, HOLD)
        // O rastro passa sozinho uma vez pela foto, para mostrar que existe.
        .fromTo(lens.current, { power: 0, x: 0.18, y: 0.62 }, { power: 1, duration: 0.5, onUpdate: paint }, ">-0.35")
        .to(lens.current, { x: 0.78, y: 0.24, duration: 1.5, ease: "sine.inOut", onUpdate: paint }, "<")
        .to(lens.current, { power: 0, duration: 0.5, onUpdate: paint }, ">-0.3")
        .call(() => void (busy.current = false));
    }, node);
    // Sem placa de vídeo a promessa falha, e fica a imagem da página, com a lente redonda do CSS.
    void develop(node, image, { depth, hand: lens.current, shown, signal: ended.signal }).catch(() => {});
    return () => {
      ended.abort();
      context.revert();
      busy.current = false;
      delete node.dataset.armed;
      node.removeAttribute("style");
      signal("reveal", 1);
    };
  }, [still, depth]);

  function look(event: PointerEvent<HTMLDivElement>, power: number) {
    if (event.pointerType !== "mouse" || busy.current || isStill()) return;
    const box = event.currentTarget.getBoundingClientRect();
    const at = { x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height };
    // Quem entra na foto por outro lado não arrasta o rastro desde onde saiu.
    if (power && lens.current.power < 0.05) Object.assign(lens.current, at);
    gsap.to(lens.current, { ...at, power, duration: power ? 0.35 : 0.6, overwrite: true, onUpdate: paint });
  }

  return (
    <div
      ref={frame}
      data-anchor=""
      data-hold=""
      onPointerMove={(event) => look(event, 1)}
      onPointerLeave={(event) => look(event, 0)}
      className="portrait"
    >
      {children}
    </div>
  );
}
