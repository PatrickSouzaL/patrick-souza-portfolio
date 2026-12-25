import { HomePage } from "@/components/pages/home";
import { en } from "@/content/en";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata(en, "/");

export default function Page() {
  return <HomePage t={en} />;
}
