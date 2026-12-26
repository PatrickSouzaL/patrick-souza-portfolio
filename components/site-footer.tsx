import Link from "next/link";
import { contact } from "@/content/contact";
import type { Dictionary } from "@/content/dictionary";
import { localPath } from "@/lib/locale";
import { ExternalLink } from "./external-link";

export function SiteFooter({ t }: { t: Dictionary }) {
  const { name, location } = t.profile;
  const text = t.ui.footer;
  return (
    <footer className="border-t border-ink/10">
      <div data-quiet="" className="shell flex flex-wrap items-center gap-x-8 gap-y-1 py-5 text-note text-mute md:py-8">
        <p className="mr-auto">
          <span className="font-semibold text-ink">{name}</span>
          <span className="block">
            {location}. {text.note}
          </span>
        </p>
        <div className="flex flex-wrap gap-x-6">
          <Link href={localPath(t.locale, "/lab")} className="text-link tap">
            {text.lab}
          </Link>
          <ExternalLink href={contact.linkedin} hint={t.ui.newTab} className="text-link tap">
            LinkedIn
          </ExternalLink>
          <ExternalLink href={contact.github} hint={t.ui.newTab} className="text-link tap">
            GitHub
          </ExternalLink>
        </div>
      </div>
    </footer>
  );
}
