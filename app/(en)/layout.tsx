import type { ReactNode } from "react";
import { SiteDocument } from "@/components/site-document";
import { en } from "@/content/en";
import { siteMetadata } from "@/lib/metadata";

export { viewport } from "@/lib/metadata";
export const metadata = siteMetadata(en);

export default function EnglishLayout({ children }: { children: ReactNode }) {
  return <SiteDocument t={en}>{children}</SiteDocument>;
}
