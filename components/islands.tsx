"use client";

import { Activity, type ComponentProps, lazy } from "react";
import { near } from "@/lib/near";

/*
 * Cada seção interativa é uma ilha: o HTML vem pronto na página, e o código só é buscado e ligado quando ela está
 * perto da tela. `Activity`, e não `Suspense`, porque ele mantém o conteúdo no lugar dentro do HTML estático:
 * uma fronteira de `Suspense` desse tamanho iria para um bloco oculto no fim da página, invisível sem script.
 * O texto chega por propriedade, já no idioma da página: o código das ilhas é o mesmo para os dois.
 */
const TrampoDemo = lazy(() => near("trampo-app").then(() => import("./trampo/trampo-demo")));
const ApprovalFlow = lazy(() => near("lancaqi").then(() => import("./lancaqi/approval-flow")));
const ReportTabs = lazy(() => near("analise-de-disco").then(() => import("./report/report-tabs")));
const BadgeLink = lazy(() => near("aws").then(() => import("./badge-link")));
const StackList = lazy(() => near("stack").then(() => import("./home/stack-list")));
const ContactPanel = lazy(() => near("contato").then(() => import("./home/contact-panel")));

export const TrampoIsland = (props: ComponentProps<typeof TrampoDemo>) => (
  <Activity>
    <TrampoDemo {...props} />
  </Activity>
);

export const ApprovalIsland = (props: ComponentProps<typeof ApprovalFlow>) => (
  <Activity>
    <ApprovalFlow {...props} />
  </Activity>
);

export const ReportIsland = (props: ComponentProps<typeof ReportTabs>) => (
  <Activity>
    <ReportTabs {...props} />
  </Activity>
);

export const BadgeIsland = (props: ComponentProps<typeof BadgeLink>) => (
  <Activity>
    <BadgeLink {...props} />
  </Activity>
);

export const StackIsland = (props: ComponentProps<typeof StackList>) => (
  <Activity>
    <StackList {...props} />
  </Activity>
);

export const ContactIsland = (props: ComponentProps<typeof ContactPanel>) => (
  <Activity>
    <ContactPanel {...props} />
  </Activity>
);
