import { HomePage } from "@/components/pages/home";
import { pt } from "@/content";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata(pt, "/");

export default function Page() {
  return <HomePage t={pt} />;
}
