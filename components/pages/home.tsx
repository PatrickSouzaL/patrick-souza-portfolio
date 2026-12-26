import { About } from "@/components/home/about";
import { Aws } from "@/components/home/aws";
import { Contact } from "@/components/home/contact";
import { DiskTool } from "@/components/home/disk-tool";
import { Hero } from "@/components/home/hero";
import { LancaQi } from "@/components/home/lancaqi";
import { ProjectIndex } from "@/components/home/project-index";
import { Stack } from "@/components/home/stack";
import { Trampo } from "@/components/home/trampo";
import { Backbone } from "@/components/system/backbone";
import type { Dictionary } from "@/content/dictionary";

export function HomePage({ t }: { t: Dictionary }) {
  const [trampo, lancaqi, disco] = t.cases;
  const { map, home } = t.ui.system;
  const nodes = [{ id: "abertura", number: "00", label: home }, ...Object.entries(t.marks).map(([id, mark]) => ({ id, ...mark }))];
  return (
    <main id="conteudo">
      <Hero t={t} />
      <ProjectIndex t={t} />
      <Trampo t={t} item={trampo} />
      <LancaQi t={t} item={lancaqi} />
      <DiskTool t={t} item={disco} />
      <Aws t={t} />
      <Stack t={t} />
      <About t={t} />
      <Contact t={t} />
      <Backbone nodes={nodes} label={map} />
    </main>
  );
}
