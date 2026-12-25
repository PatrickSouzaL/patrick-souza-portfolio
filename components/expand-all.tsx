"use client";

import { useState } from "react";
import type { Ui } from "@/content/dictionary";
import { Icon } from "./icon";

/** Só no celular: abre todos os acordeões da página, para quem prefere ler tudo de uma vez, e fecha de novo. */
export function ExpandAll({ text }: { text: Ui["expand"] }) {
  const [open, setOpen] = useState(false);

  function toggle() {
    for (const fold of document.querySelectorAll<HTMLDetailsElement>("details.fold")) fold.open = !open;
    setOpen(!open);
  }

  return (
    <button type="button" aria-pressed={open} onClick={toggle} className="text-link tap mt-2 gap-2 lg:hidden">
      <Icon name="panel" className="size-5" />
      {open ? text.none : text.all}
    </button>
  );
}
