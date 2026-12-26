import Link from "next/link";
import type { Dictionary } from "@/content/dictionary";
import { localPath } from "@/lib/locale";
import { terminalData } from "@/lib/terminal-data";
import { LanguageToggle } from "./language-toggle";
import { BrandName, MenuButton, type NavLink, SiteNav } from "./site-nav";
import { TerminalButton } from "./terminal/terminal-button";

export function SiteHeader({ t, path }: { t: Dictionary; path?: string }) {
  const { nav, language, terminal } = t.ui;
  const home = localPath(t.locale, "/");
  const links: readonly NavLink[] = [
    { href: localPath(t.locale, "/#projetos"), label: nav.projects },
    { href: localPath(t.locale, "/#aws"), label: nav.aws },
    { href: localPath(t.locale, "/#stack"), label: nav.stack },
    { href: localPath(t.locale, "/#sobre"), label: nav.about },
    { href: localPath(t.locale, "/lab"), label: nav.lab },
    { href: localPath(t.locale, "/#contato"), label: nav.contact },
  ];
  return (
    <header className="site-header">
      <div data-quiet="0.85" className="site-bar">
        <span aria-hidden="true" className="progress" />
        <div className="shell flex h-full items-center gap-x-2 md:gap-x-4 lg:gap-x-6">
          <Link href={home} className="tap mr-auto gap-3 text-base font-semibold tracking-tight">
            {/* O mesmo desenho do ícone da aba: três pinos do relevo. */}
            <svg viewBox="0 0 20 20" aria-hidden="true" className="size-6">
              <path className="fill-mute" d="M0 12h5v8H0zM15 8h5v12h-5z" />
              <path className="fill-phosphor" d="M7.500 0h5v20h-5z" />
            </svg>
            <BrandName home={home}>{t.profile.name}</BrandName>
          </Link>
          <SiteNav links={links} label={nav.label} />
          <LanguageToggle locale={t.locale} label={language} path={path} />
          <TerminalButton data={terminalData(t)} text={terminal} hint={t.ui.newTab} />
          <MenuButton label={nav.menu} />
        </div>
      </div>
    </header>
  );
}
