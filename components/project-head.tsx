import type { ReactNode } from "react";
import type { Dictionary, Project } from "@/content/dictionary";
import { Eyebrow } from "./eyebrow";
import { Fold } from "./fold";
import { ProjectLinks } from "./project-links";

interface ProjectHeadProps {
  t: Dictionary;
  item: Project;
  /** O que o acordeão do celular diz que tem dentro. */
  inside: string;
  children?: ReactNode;
}

/**
 * A capa de um projeto: o que é, em que estado está e por onde entrar, com o fundo vivo ao lado. No celular ficam o nome
 * e o resumo, e o resto espera em um acordeão, para a peça interativa chegar logo.
 */
export function ProjectHead({ t, item, inside, children }: ProjectHeadProps) {
  return (
    <div className="cover">
      <Eyebrow t={t} id={item.slug} />
      <div data-plane="9" data-quiet="" className="mt-4 lg:mt-7 lg:w-fit">
        <h2 id={`${item.slug}-titulo`} data-title="" className="cover-title">
          {item.name}
        </h2>
        <p data-reveal="" className="lead mt-2 text-balance lg:hidden">
          {item.tagline}
        </p>
      </div>
      <Fold bare title={inside} className="mt-3 lg:mt-5">
        <div data-reveal="" data-plane="4" data-quiet="" className="max-w-[42rem] pb-2">
          <p className="lg:lead">{item.definition}</p>
          <p className="status prose-line mt-3 text-note lg:mt-4">{item.status}</p>
          <div className="mt-4 lg:mt-7">
            <ProjectLinks t={t} item={item} />
          </div>
        </div>
        {children}
      </Fold>
    </div>
  );
}
