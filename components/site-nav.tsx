"use client";

import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useRef } from "react";
import { Icon } from "./icon";

export interface NavLink {
  href: Route;
  label: string;
}

/**
 * Uma lista só para as duas telas. No computador é uma linha de links; no celular, um painel nativo (`popover`),
 * que abre sem script, fecha com Esc ou com um toque fora e devolve o foco ao botão.
 */
export function SiteNav({ links, label }: { links: readonly NavLink[]; label: string }) {
  const nav = useRef<HTMLElement>(null);

  function close() {
    if (nav.current?.matches(":popover-open")) nav.current.hidePopover();
  }

  return (
    <nav ref={nav} id="menu" popover="auto" aria-label={label} className="site-nav">
      <ul className="md:flex md:items-center md:gap-x-5">
        {links.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              onClick={close}
              className="text-link tap w-full justify-between px-4 text-[1.0625rem] decoration-transparent max-md:min-h-12 md:w-auto md:justify-center md:px-1 md:text-control"
            >
              {link.label}
              <Icon name="arrow" className="size-5 text-mute md:hidden" />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** O nome já é o título da abertura: na home, o cabeçalho mostra só o símbolo, e o leitor de tela continua ouvindo a marca. */
export function BrandName({ home, children }: { home: string; children: ReactNode }) {
  return <span className={usePathname() === home ? "sr-only" : "brand min-[24rem]:whitespace-nowrap"}>{children}</span>;
}

export function MenuButton({ label }: { label: string }) {
  return (
    <button type="button" popoverTarget="menu" className="quiet-button min-h-11 w-11 justify-center px-0 md:hidden">
      <Icon name="menu" className="size-6" />
      <span className="sr-only">{label}</span>
    </button>
  );
}
