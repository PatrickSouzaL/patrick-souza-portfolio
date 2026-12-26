import type { SceneName } from "@/components/field/scenes";

/**
 * Um quadro parado do fundo vivo, com o mesmo enquadramento, gerado por `npm run poster`. O da primeira cena da página
 * (`eager`) já está na tela quando ela chega, e a cena viva assume o lugar dele. Os outros só aparecem com movimento
 * reduzido, sem script, sem placa de vídeo ou com economia de dados: escondidos e com `loading="lazy"`, nem são baixados.
 * `<picture>` puro porque a tela em pé tem outra arte, e não só outro tamanho.
 */
export function SceneStill({ scene, eager = false }: { scene: SceneName; eager?: boolean }) {
  return (
    <div aria-hidden="true" data-first={eager ? "" : undefined} className="scene-still">
      <picture>
        <source media="(min-aspect-ratio: 4/5)" srcSet={`/assets/cena-${scene}.webp`} width={1600} height={900} />
        <img src={`/assets/cena-${scene}-retrato.webp`} alt="" width={720} height={1440} decoding="async" loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : "low"} />
      </picture>
    </div>
  );
}
