import type { SceneName } from "@/components/field/scenes";

/**
 * Um quadro parado do fundo vivo, com o mesmo enquadramento, gerado por `npm run poster`. Só aparece com movimento
 * reduzido, sem script, sem placa de vídeo ou com economia de dados. `<picture>` puro porque a tela em pé tem outra
 * arte, e não só outro tamanho. Escondido e com `loading="lazy"`, o navegador não o baixa.
 */
export function SceneStill({ scene, eager = false }: { scene: SceneName; eager?: boolean }) {
  return (
    <div aria-hidden="true" className="scene-still">
      <picture>
        <source media="(min-aspect-ratio: 4/5)" srcSet={`/assets/cena-${scene}.webp`} width={1600} height={900} />
        <img src={`/assets/cena-${scene}-retrato.webp`} alt="" width={720} height={1440} decoding="async" loading="lazy" fetchPriority={eager ? "high" : "low"} />
      </picture>
    </div>
  );
}
