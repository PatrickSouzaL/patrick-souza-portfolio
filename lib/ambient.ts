import { type RefObject, useEffect, useEffectEvent } from "react";
import { REVEAL } from "./motion";
import { STILL } from "./use-media";

/**
 * Maestro da vida ambiente. Só uma cena se mexe por vez: a que cruza o meio da tela. Ela recebe `data-live="sim"`, e
 * todo laço do CSS nasce dentro desse atributo. Fora da tela, com a aba oculta ou com movimento reduzido, ninguém tem a
 * vez. Quem sai passa por `data-live="fim"`, o tempo de o CSS apagar o laço antes de ele deixar de existir.
 */
export const TURN = "ambiente:vez";
/** Uma faixa de 1% no meio da tela: estreita demais para duas cenas caberem nela. */
const MIDDLE = "-50% 0px -49% 0px";

const crossing = new Set<HTMLElement>();
const ending = new WeakMap<HTMLElement, ReturnType<typeof setTimeout>>();
let live: HTMLElement | undefined;
let observer: IntersectionObserver | undefined;

function settle() {
  const next = document.hidden || matchMedia(STILL).matches ? undefined : [...crossing].at(-1);
  if (next === live) return;
  const last = live;
  live = next;
  if (last) {
    last.dataset.live = "fim";
    ending.set(last, setTimeout(() => last.removeAttribute("data-live"), REVEAL));
  }
  if (next) {
    clearTimeout(ending.get(next));
    next.dataset.live = "sim";
  }
  for (const scene of [last, next]) scene?.dispatchEvent(new Event(TURN));
}

/** Põe uma cena na fila do maestro. */
export function watchScene(scene: HTMLElement) {
  if (!observer) {
    observer = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) crossing[isIntersecting ? "add" : "delete"](target as HTMLElement);
        settle();
      },
      { rootMargin: MIDDLE },
    );
    document.addEventListener("visibilitychange", settle);
    matchMedia(STILL).addEventListener("change", settle);
  }
  observer.observe(scene);
  return () => {
    observer?.unobserve(scene);
    crossing.delete(scene);
    settle();
  };
}

/** Cena dentro de uma ilha: entra na fila só depois de o React assumir o nó. */
export function useScene(target: RefObject<HTMLElement | null>) {
  useEffect(() => (target.current ? watchScene(target.current) : undefined), [target]);
}

/** O que o CSS não faz sozinho: `start` corre enquanto a cena em volta tem a vez, e devolve como parar. */
export function useLive(target: RefObject<HTMLElement | null>, start: () => () => void) {
  const begin = useEffectEvent(start);

  useEffect(() => {
    const scene = target.current?.closest<HTMLElement>("[data-ambient]");
    if (!scene) return;
    let stop: (() => void) | undefined;
    const sync = () => {
      stop?.();
      stop = scene.dataset.live === "sim" ? begin() : undefined;
    };
    sync();
    scene.addEventListener(TURN, sync);
    return () => {
      scene.removeEventListener(TURN, sync);
      stop?.();
    };
  }, [target]);
}
