import { useCallback, useSyncExternalStore } from "react";

export const STILL = "(prefers-reduced-motion: reduce)";
/** Ponteiro de verdade: só aqui existem tilt, efeito magnético e campo que segue o cursor. */
export const FINE = "(hover: hover) and (pointer: fine)";

/** Consulta de mídia como estado. No servidor vale `server`, e o navegador corrige depois de hidratar. */
export function useMedia(query: string, server = false) {
  const subscribe = useCallback(
    (notify: () => void) => {
      const media = matchMedia(query);
      media.addEventListener("change", notify);
      return () => media.removeEventListener("change", notify);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => matchMedia(query).matches,
    () => server,
  );
}
