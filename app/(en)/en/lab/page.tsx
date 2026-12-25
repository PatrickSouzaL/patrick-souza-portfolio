import { LabPage } from "@/components/pages/lab";
import { en } from "@/content/en";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata(en, "/lab", { title: en.ui.lab.title, description: en.lab.page.description });

export default function Page() {
  return <LabPage t={en} />;
}
