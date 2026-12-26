import Link from "next/link";
import type { Dictionary } from "@/content/dictionary";
import type { CaseStudy } from "@/content/schema";
import { localPath } from "@/lib/locale";
import { ExternalLink } from "./external-link";
import { Icon } from "./icon";

/** As saídas de um projeto: por dentro, no ar e no código. */
export function ProjectLinks({ t, item }: { t: Dictionary; item: CaseStudy }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 sm:gap-x-5">
      <Link href={localPath(t.locale, `/cases/${item.slug}`)} className="quiet-button font-semibold max-sm:w-full max-sm:justify-between">
        {t.ui.project.inside}
        <span className="sr-only">: {item.name}</span>
        <Icon name="arrow" className="nudge size-5" />
      </Link>
      {item.links.live && (
        <ExternalLink href={item.links.live.href} hint={t.ui.newTab} className="text-link tap gap-2 text-base">
          {item.links.live.label}
          <Icon name="external" className="size-5" />
        </ExternalLink>
      )}
      <ExternalLink href={item.links.repo} hint={t.ui.newTab} className="text-link tap gap-2 text-base">
        {t.ui.project.code}
        <span className="sr-only">: {item.name}</span>
        <Icon name="external" className="size-5" />
      </ExternalLink>
    </div>
  );
}
