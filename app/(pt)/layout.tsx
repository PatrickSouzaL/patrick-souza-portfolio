import type { ReactNode } from "react";
import { SiteDocument } from "@/components/site-document";
import { pt } from "@/content";
import { siteMetadata } from "@/lib/metadata";

export { viewport } from "@/lib/metadata";
export const metadata = siteMetadata(pt);

export default function PortugueseLayout({ children }: { children: ReactNode }) {
  return <SiteDocument t={pt}>{children}</SiteDocument>;
}
