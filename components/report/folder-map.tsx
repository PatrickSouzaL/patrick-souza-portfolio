import { type CSSProperties, type PointerEvent, useMemo, useRef, useState } from "react";
import { useScene } from "@/lib/ambient";
import { fill } from "@/lib/fill";
import { folderBlocks } from "@/lib/folder-blocks";
import { formatGb, formatPercent } from "@/lib/format";
import { useMedia } from "@/lib/use-media";
import { useSignature } from "@/lib/use-signature";
import type { ReportProps } from "./disk-report";

const NONE = -1;
/** Distância entre o ponteiro e o rótulo que o segue. */
const TIP_GAP = 14;

/**
 * Mapa das pastas. A área de cada bloco é proporcional ao espaço no disco, com as subpastas por dentro. A lista ao
 * lado diz o mesmo em texto e é o controle de verdade, por teclado e leitor de tela; o mapa é a figura, com o
 * ponteiro como atalho. Apontar um bloco destaca a linha dele, e apontar a linha destaca o bloco. No celular os
 * blocos ficariam pequenos demais, e a própria lista vira o gráfico de barras.
 */
export function FolderMap({ report: { folders, disk }, text, locale }: ReportProps) {
  const blocks = useMemo(() => folderBlocks(folders), [folders]);
  const biggest = folders[0].gb;
  const share = (gb: number) => formatPercent(gb / disk.localGb);
  const root = useRef<HTMLDivElement>(null);
  const map = useRef<HTMLDivElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const wide = useMedia("(min-width: 64rem)", true);
  const [chosen, setChosen] = useState<number | null>(null);
  const [peek, setPeek] = useState({ index: 0, on: false });
  // No computador o mapa sempre tem uma pasta aberta ao lado; no celular o resumo vem fechado, já no CSS.
  const selected = chosen ?? (wide ? 0 : NONE);
  const pointed = folders[peek.index]!;
  useSignature(root);
  useScene(root);

  function toggle(index: number) {
    setChosen(!wide && index === selected ? NONE : index);
  }

  /** Põe o rótulo perto do ponto, sempre inteiro dentro do mapa. */
  function placeTip(x: number, y: number) {
    const area = map.current;
    const label = tip.current;
    if (!area || !label) return;
    const left = Math.min(Math.max(x + TIP_GAP, 0), area.clientWidth - label.offsetWidth);
    const top = Math.min(Math.max(y - label.offsetHeight - TIP_GAP, 0), area.clientHeight - label.offsetHeight);
    label.style.transform = `translate(${left}px, ${top}px)`;
  }

  function follow(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse") return;
    const box = event.currentTarget.getBoundingClientRect();
    placeTip(event.clientX - box.left, event.clientY - box.top);
  }

  /** Vindo da lista não há ponteiro sobre o mapa: o rótulo vai para o meio do bloco. */
  function point(index: number) {
    const block = map.current?.querySelectorAll<HTMLElement>(".folder-block")[index];
    if (block?.offsetWidth) placeTip(block.offsetLeft + block.offsetWidth / 2 - TIP_GAP, block.offsetTop + block.offsetHeight / 2 + TIP_GAP);
    setPeek({ index, on: true });
  }

  const release = () => setPeek((last) => ({ ...last, on: false }));

  return (
    <div ref={root} data-ambient="ilha" className="folder-map grid items-start gap-6 lg:grid-cols-[7fr_5fr] lg:gap-8">
      <div
        ref={map}
        role="img"
        aria-label={fill(text.map, { count: folders.length })}
        onPointerMove={follow}
        onPointerLeave={release}
        className="relative hidden aspect-[5/4] w-full overflow-clip lg:block"
      >
        {folders.map((folder, index) => {
          const block = blocks[index];
          if (!block) return null;
          return (
            <div
              key={folder.name}
              onClick={() => toggle(index)}
              onPointerEnter={(event) => event.pointerType === "mouse" && setPeek({ index, on: true })}
              data-on={index === selected}
              data-peek={peek.on && index === peek.index}
              className="folder-block"
              style={{ ...block.style, "--ordem": index, "--centro": block.center } as CSSProperties}
            >
              <span className="folder-label">
                <span className="block font-semibold">{folder.name}</span>
                <span className="mt-0.5 block font-mono text-code whitespace-nowrap">{formatGb(folder.gb, locale)}</span>
              </span>
              <span className="folder-cells">
                {block.cells.map((cell, order) => (
                  <span key={cell.left + cell.top} style={{ ...cell, "--celula": order } as CSSProperties} />
                ))}
              </span>
            </div>
          );
        })}
        <span aria-hidden="true" className="ambient">
          <span className="map-scan" />
        </span>
        <div ref={tip} aria-hidden="true" data-on={peek.on} className="folder-tip">
          <span className="block font-semibold">{pointed.name}</span>
          <span className="block font-mono text-code">
            {formatGb(pointed.gb, locale)} · {share(pointed.gb)}
          </span>
        </div>
      </div>

      <div className="relative">
        <ul>
          {folders.map((folder, index) => {
            const open = index === selected;
            return (
              <li key={folder.name} data-peek={peek.on && index === peek.index} className="folder-row border-t border-ink/11 first:border-t-0">
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => toggle(index)}
                  onPointerEnter={(event) => event.pointerType === "mouse" && point(index)}
                  onPointerLeave={release}
                  onFocus={(event) => event.currentTarget.matches(":focus-visible") && point(index)}
                  onBlur={release}
                  className="row-light block min-h-12 w-full cursor-pointer py-2 text-left lg:py-2.5"
                >
                  <span className="flex items-baseline justify-between gap-4">
                    <span className={open ? "font-semibold" : ""}>{folder.name}</span>
                    <span className="shrink-0 text-base">
                      <span className="font-mono text-code">{formatGb(folder.gb, locale)}</span>
                      <span className="ml-3 inline-block w-[4ch] text-right font-mono text-code text-mute">{share(folder.gb)}</span>
                    </span>
                  </span>
                  <span aria-hidden="true" className="folder-share lg:hidden" style={{ "--centro": (index + 0.5) / folders.length } as CSSProperties}>
                    <span style={{ transform: `scaleX(${folder.gb / biggest})`, "--ordem": index } as CSSProperties} />
                  </span>
                </button>
                {open && (
                  <div data-first={chosen === null} className="folder-detail enter pb-4">
                    <ul>
                      {folder.children.map((child) => (
                        <li key={child.name} className="relative flex items-baseline justify-between gap-4 overflow-clip py-1 pl-4 text-base text-soft">
                          <span aria-hidden="true" className="folder-bar" style={{ transform: `scaleX(${child.gb / folder.gb})` }} />
                          <span className="relative min-w-0 truncate font-mono text-code">{child.name}</span>
                          <span className="relative shrink-0 pr-2 font-mono text-code text-ink">{formatGb(child.gb, locale)}</span>
                        </li>
                      ))}
                    </ul>
                    {folder.note && <p className="mt-2 pl-4 text-base leading-normal text-soft">{folder.note}</p>}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        <span aria-hidden="true" className="ambient overflow-clip lg:hidden">
          <span className="list-scan" />
        </span>
      </div>
    </div>
  );
}
