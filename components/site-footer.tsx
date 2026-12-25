import Link from "next/link";
import { contact } from "@/content/contact";
import type { Dictionary } from "@/content/dictionary";
import { localPath } from "@/lib/locale";
import { SiteClock } from "./site-clock";

/** As páginas são fixas: este módulo só corre quando elas são geradas, no build de cada versão. */
const builtAt = Date.now();

export function SiteFooter({ t }: { t: Dictionary }) {
  const { name, location } = t.profile;
  const text = t.ui.footer;
  return (
    <footer className="border-t border-ink/10">
      <div className="shell flex flex-wrap items-center gap-x-8 gap-y-1 py-5 text-base leading-normal text-mute md:py-8">
        <div className="mr-auto">
          <p>
            <span className="font-semibold text-ink">{name}</span>
            <span className="block">{location}. {text.note}</span>
          </p>
          <SiteClock since={builtAt} place={text.place} age={text.age} />
        </div>
        <div className="flex flex-wrap gap-x-6">
          <Link href={localPath(t.locale, "/lab")} className="text-link tap">
            {text.lab}
          </Link>
          <a href={contact.linkedin} className="text-link tap">
            LinkedIn
          </a>
          <a href={contact.github} className="text-link tap">
            GitHub
          </a>
        </div>
      </div>
    </footer>
  );
}
