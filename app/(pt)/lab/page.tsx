import { LabPage } from "@/components/pages/lab";
import { pt } from "@/content";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata(pt, "/lab", { title: pt.ui.lab.title, description: pt.lab.page.description });

export default function Page() {
  return <LabPage t={pt} />;
}
