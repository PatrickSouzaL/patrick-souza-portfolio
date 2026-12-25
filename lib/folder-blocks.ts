import type { Folder } from "@/content/disk-report";
import { type Rect, squarify } from "./squarify";

const AREA: Rect = { x: 0, y: 0, w: 160, h: 116 };

const place = (rect: Rect, inside: Rect) => ({
  left: `${(rect.x / inside.w) * 100}%`,
  top: `${(rect.y / inside.h) * 100}%`,
  width: `${(rect.w / inside.w) * 100}%`,
  height: `${(rect.h / inside.h) * 100}%`,
});

/** Cada pasta vira um bloco, e as subpastas dividem o bloco entre si, da maior para a menor. */
export function folderBlocks(folders: readonly Folder[]) {
  const scale = (AREA.w * AREA.h) / folders.reduce((sum, folder) => sum + folder.gb, 0);
  return squarify(
    folders.map((folder) => folder.gb * scale),
    AREA,
  ).map((block, index) => {
    const inside: Rect = { x: 0, y: 0, w: block.w, h: block.h };
    const sizes = (folders[index]?.children ?? []).map((child) => child.gb * scale).sort((x, y) => y - x);
    return {
      style: place(block, AREA),
      /** Meio do bloco na largura do mapa, de 0 a 1: é a hora em que a linha de varredura passa por ele. */
      center: (block.x + block.w / 2) / AREA.w,
      cells: squarify(sizes, inside).map((cell) => place(cell, inside)),
    };
  });
}
