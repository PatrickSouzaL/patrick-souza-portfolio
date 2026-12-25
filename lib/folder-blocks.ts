import type { Folder } from "@/content/disk-report";
import { type Rect, squarify } from "./squarify";

const AREA: Rect = { x: 0, y: 0, w: 160, h: 116 };

/** Um lugar no mapa, em porcentagem. */
export interface Place {
  left: number;
  top: number;
  width: number;
  height: number;
}

const place = (rect: Rect, inside: Rect): Place => ({
  left: (rect.x / inside.w) * 100,
  top: (rect.y / inside.h) * 100,
  width: (rect.w / inside.w) * 100,
  height: (rect.h / inside.h) * 100,
});

export const percent = ({ left, top, width, height }: Place) => ({ left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%` });

/** Cada pasta vira um bloco, e as subpastas dividem o bloco entre si, da maior para a menor. */
export function folderBlocks(folders: readonly Folder[]) {
  const scale = (AREA.w * AREA.h) / folders.reduce((sum, folder) => sum + folder.gb, 0);
  return squarify(
    folders.map((folder) => folder.gb * scale),
    AREA,
  ).map((block, index) => {
    const inside: Rect = { x: 0, y: 0, w: block.w, h: block.h };
    const children = [...(folders[index]?.children ?? [])].sort((x, y) => y.gb - x.gb);
    const cells = squarify(
      children.map((child) => child.gb * scale),
      inside,
    );
    return { place: place(block, AREA), cells: children.map((child, order) => ({ ...child, place: place(cells[order]!, inside) })) };
  });
}
