import { stack, stackLinks } from "../content/stack";

/** As ligações da stack como pares de posições na lista: é assim que o fundo e o grafo da seção as percorrem. */
export const stackEdges: ReadonlyArray<readonly [number, number]> = stackLinks.map(
  ([a, b]) => [stack.findIndex((item) => item.id === a), stack.findIndex((item) => item.id === b)] as const,
);
