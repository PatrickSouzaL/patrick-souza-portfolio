import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icon";
import { SiteDocument } from "@/components/site-document";
import { SceneStill } from "@/components/system/scene-still";
import { pt } from "@/content";
import { en } from "@/content/en";
import { siteMetadata } from "@/lib/metadata";

export { viewport } from "@/lib/metadata";
export const metadata: Metadata = { ...siteMetadata(pt), title: pt.ui.notFound.title };

/** Uma página só para qualquer endereço que não existe. Como ele não diz o idioma, ela responde nos dois. */
export default function NotFound() {
  return (
    <SiteDocument t={pt} path="/">
      <main id="conteudo" data-stop="404" data-scene="opening" className="relative isolate">
        <SceneStill scene="opening" eager />
        <div className="shell flex min-h-[92svh] flex-col items-start justify-center pt-32 pb-16">
          <div data-quiet="" className="over-still w-fit">
            <h1 className="display-1">{pt.ui.notFound.title}</h1>
            <p className="lead mt-5">{pt.ui.notFound.text}</p>
          </div>
          <Link href="/" prefetch={false} className="cta mt-8">
            {pt.ui.notFound.back} <Icon name="arrow" className="nudge size-5" />
          </Link>
          <div lang="en" data-quiet="" className="over-still mt-12 border-t border-ink/14 pt-6">
            <h2 className="display-3">{en.ui.notFound.title}</h2>
            <p className="mt-2 text-base text-soft">{en.ui.notFound.text}</p>
            <Link href="/en" prefetch={false} className="text-link tap mt-1">
              {en.ui.notFound.back}
            </Link>
          </div>
        </div>
      </main>
    </SiteDocument>
  );
}
