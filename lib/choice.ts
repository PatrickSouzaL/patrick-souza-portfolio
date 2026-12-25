import { useSyncExternalStore } from "react";

const CHANGED = "escolha";

/** Uma preferência de liga e desliga guardada no navegador. Começa ligada, e sem armazenamento vale só na visita. */
export function useChoice(key: string) {
  const on = useSyncExternalStore(
    (notify) => {
      addEventListener(CHANGED, notify);
      addEventListener("storage", notify);
      return () => {
        removeEventListener(CHANGED, notify);
        removeEventListener("storage", notify);
      };
    },
    () => read(key),
    () => true,
  );
  return [on, () => write(key, !on)] as const;
}

const fallback = new Map<string, boolean>();

function read(key: string) {
  try {
    return localStorage.getItem(key) !== "off";
  } catch {
    return fallback.get(key) ?? true;
  }
}

function write(key: string, on: boolean) {
  fallback.set(key, on);
  try {
    localStorage.setItem(key, on ? "on" : "off");
  } catch {
    // Sem armazenamento, a escolha fica na memória desta visita.
  }
  dispatchEvent(new Event(CHANGED));
}
