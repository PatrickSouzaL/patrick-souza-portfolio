import type { ReactNode } from "react";
import type { Dictionary, Project } from "@/content/dictionary";
import { Eyebrow } from "./eyebrow";
import { ProjectLinks } from "./project-links";

/** Todo projeto se apresenta igual: o que é, em que estado está e por onde entrar. O que muda é a coluna ao lado. */
export function ProjectHead({ t, item, children }: { t: Dictionary; item: Project; children?: ReactNode }) {
  return (
    <>
      <Eyebrow t={t} id={item.slug} />
      <div className="grid-12 mt-5 gap-y-5 lg:mt-6 lg:gap-y-8">
        <div data-reveal="" className="col-span-12 lg:col-span-7">
          <h2 id={`${item.slug}-titulo`} className="display-2">
            {item.name}
          </h2>
          <p className="lead mt-3 max-w-[44rem] lg:mt-4">{item.definition}</p>
          <p className="status mt-3 max-w-[44rem] lg:mt-4">{item.status}</p>
          <div className="mt-5 lg:mt-8">
            <ProjectLinks t={t} item={item} />
          </div>
        </div>
        {children}
      </div>
    </>
  );
}
