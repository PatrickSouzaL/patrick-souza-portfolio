import { type RefObject, useEffect } from "react";

/**
 * Um carrossel com a altura do painel da vez, e não a do mais alto: sem isto sobra um vazio embaixo dos menores. Segue
 * também o painel que cresce sozinho, como o que tem um acordeão dentro.
 */
export function useFitHeight(list: RefObject<HTMLElement | null>, current: number, on: boolean) {
  useEffect(() => {
    const box = list.current;
    const panel = box?.children[current]?.lastElementChild;
    if (!box || !panel || !on) return;
    const watcher = new ResizeObserver(() => {
      box.style.height = `${Math.ceil(panel.getBoundingClientRect().bottom - box.getBoundingClientRect().top) + 2}px`;
    });
    watcher.observe(panel);
    return () => watcher.disconnect();
  }, [list, current, on]);

  useEffect(() => {
    if (!on) list.current?.style.removeProperty("height");
  }, [list, on]);
}
