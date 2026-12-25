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
const Failover = lazy(() => near("aws").then(() => import("./aws/failover")));
const StackStage = lazy(() => near("stack").then(() => import("./stack/stack-stage")));
const Portrait = lazy(() => near("sobre").then(() => import("./about/portrait")));
const Trail = lazy(() => near("sobre").then(() => import("./about/trail")));
const ContactDesk = lazy(() => near("contato").then(() => import("./contact/contact-desk")));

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

export const FailoverIsland = (props: ComponentProps<typeof Failover>) => (
  <Activity>
    <Failover {...props} />
  </Activity>
);

export const StackIsland = (props: ComponentProps<typeof StackStage>) => (
  <Activity>
    <StackStage {...props} />
  </Activity>
);

export const PortraitIsland = (props: ComponentProps<typeof Portrait>) => (
  <Activity>
    <Portrait {...props} />
  </Activity>
);

export const TrailIsland = (props: ComponentProps<typeof Trail>) => (
  <Activity>
    <Trail {...props} />
  </Activity>
);

export const ContactIsland = (props: ComponentProps<typeof ContactDesk>) => (
  <Activity>
    <ContactDesk {...props} />
  </Activity>
);
