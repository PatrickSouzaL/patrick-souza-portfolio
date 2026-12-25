/**
 * Quadro parado com o mesmo enquadramento da cena, gerado por `npm run poster`.
 * `<picture>` puro porque cada largura tem uma arte diferente, e não só um tamanho diferente.
 */
export function ReliefPoster({ lazy = false }: { lazy?: boolean }) {
  return (
    <picture>
      <source media="(min-width: 48rem)" srcSet="/assets/relevo.webp" width={2640} height={1200} />
      <img
        src="/assets/relevo-retrato.webp"
        alt=""
        width={840}
        height={1260}
        decoding="async"
        loading={lazy ? "lazy" : undefined}
        className="absolute inset-0 size-full object-cover"
      />
    </picture>
  );
}
