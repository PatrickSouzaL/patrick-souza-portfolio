"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { watchScene } from "@/lib/ambient";

/** Entrega ao maestro as cenas que vêm prontas do servidor. As de dentro das ilhas se apresentam sozinhas. */
export function AmbientScenes() {
  const path = usePathname();

  useEffect(() => {
    const stops = [...document.querySelectorAll<HTMLElement>('[data-ambient="servidor"]')].map(watchScene);
    return () => stops.forEach((stop) => stop());
  }, [path]);

  return null;
}
