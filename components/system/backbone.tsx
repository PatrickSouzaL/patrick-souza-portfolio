"use client";

import { useEffect, useRef } from "react";
import { onFrame } from "@/lib/frame";
import { onRoute, reading, type Stop } from "@/lib/route";
import { STILL, useMedia } from "@/lib/use-media";

interface Node {
  id: string;
  number: string;
  label: string;
}

const PACKETS = [0, 1, 2, 3] as const;
/** A mesma condição do CSS: abaixo disto a espinha não aparece, e ninguém gasta um quadro com ela. */
const SHOWN = "(min-width: 80rem) and (min-height: 36rem)";
/** Voltas por segundo de cada pacote, da primeira seção até onde a leitura está. */
const PACE = 0.34;

/**
 * A espinha da página: um nó por seção e o tráfego que vai do começo até onde a leitura chegou. No computador é um
 * trilho na margem direita, com link para cada seção. No celular, a linha de progresso do cabeçalho faz o mesmo papel.
 */
export function Backbone({ nodes, label }: { nodes: readonly Node[]; label: string }) {
  const rail = useRef<HTMLElement>(null);
  const still = useMedia(STILL, true);
  const shown = useMedia(SHOWN);

  useEffect(() => {
    const box = rail.current;
    if (!box || !shown) return;
    const fill = box.querySelector<HTMLElement>(".backbone-fill")!;
    const packets = [...box.querySelectorAll<HTMLElement>(".backbone-packet")];
    const links = [...box.querySelectorAll<HTMLElement>("a")];
    let route: readonly Stop[] = [];
    let current = -1;
    let reach = 0;

    /** Fração do trilho: um nó por seção, a distâncias iguais. */
    const place = () => {
      const at = reading(route);
      const index = Math.min(Math.floor(at), nodes.length - 1);
      if (index !== current) {
        current = index;
        links.forEach((link, order) => {
          link.toggleAttribute("data-past", order <= index);
          if (order === index) link.setAttribute("aria-current", "location");
          else link.removeAttribute("aria-current");
        });
      }
      return Math.min(at / (nodes.length - 1), 1);
    };
    const release = onRoute((stops) => {
      route = stops;
      reach = place();
      fill.style.transform = `scaleY(${reach})`;
    });
    if (still) {
      const paint = () => (fill.style.transform = `scaleY(${place()})`);
      addEventListener("scroll", paint, { passive: true });
      return () => {
        release();
        removeEventListener("scroll", paint);
      };
    }
    const length = () => box.offsetHeight;
    let size = length();
    const resize = new ResizeObserver(() => (size = length()));
    resize.observe(box);
    const stop = onFrame((now) => {
      reach += (place() - reach) * 0.16;
      fill.style.transform = `scaleY(${reach})`;
      packets.forEach((packet, order) => {
        const run = ((now / 1000) * PACE + order / packets.length) % 1;
        packet.style.transform = `translate3d(0, ${run * reach * size}px, 0)`;
        packet.style.opacity = String(Math.min(run * 8, (1 - run) * 8, 1));
      });
    });
    return () => {
      release();
      resize.disconnect();
      stop();
    };
  }, [nodes, still, shown]);

  return (
    <nav ref={rail} aria-label={label} className="backbone">
      <span aria-hidden="true" className="backbone-line" />
      <span aria-hidden="true" className="backbone-line backbone-fill" />
      {!still && PACKETS.map((order) => <i key={order} aria-hidden="true" className="backbone-packet" />)}
      <ol>
        {nodes.map(({ id, number, label: name }) => (
          <li key={id}>
            <a href={`#${id}`}>
              <span className="backbone-label">
                <span className="font-mono">{number}</span> {name}
              </span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
