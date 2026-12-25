import type { CSSProperties } from "react";

/** Colunas de máquinas, da esquerda para a direita. As duas do meio aparecem também no celular. */
const COLUMNS = [300, 480, 680, 920, 1120, 1300] as const;
const BUS = 135;
const PUBLIC = 285;
const PRIVATE = 600;

/** Onde o pacote chega em cada nó, e em que ponto do ciclo. Os caminhos estão nos quadros `rede-*` do CSS. */
const arrivals = [
  [680, PUBLIC, 0.259],
  [680, PRIVATE, 0.46],
  [920, PRIVATE, 0.65],
  [1120, PUBLIC, 0.599],
  [1120, PRIVATE, 0.8],
  [300, PUBLIC, 0.775],
  [300, PRIVATE, 0.976],
] as const;

/**
 * Fundo da seção de AWS: uma rede desenhada em linhas quase invisíveis. Uma VPC, duas zonas, sub-redes públicas e
 * privadas, e pacotes que entram pelo Internet Gateway. Fica parada na tela enquanto o texto passa por cima.
 */
export function AwsNetwork() {
  return (
    <div aria-hidden="true" className="net">
      <div className="net-pin">
        <div className="net-map">
          <svg viewBox="0 0 1600 900" width={1600} height={900}>
            <rect x="140" y="90" width="1320" height="720" />
            {[200, 840].map((x) => (
              <g key={x}>
                <rect x={x} y="160" width="560" height="600" strokeDasharray="3 7" />
                <rect x={x + 30} y="205" width="500" height="160" />
                <rect x={x + 30} y="460" width="500" height="255" />
              </g>
            ))}
            <path d={`M800 0V${BUS}M${COLUMNS[0]} ${BUS}H${COLUMNS.at(-1)}`} />
            {COLUMNS.map((x) => (
              <g key={x}>
                <path d={`M${x} ${BUS}V${PUBLIC - 13}M${x} ${PUBLIC + 13}V${PRIVATE - 13}`} />
                <rect x={x - 13} y={PUBLIC - 13} width="26" height="26" />
                <rect x={x - 13} y={PRIVATE - 13} width="26" height="26" />
              </g>
            ))}
            <path d={`M693 ${PRIVATE}H907`} strokeDasharray="3 7" />
            <rect x="782" y="72" width="36" height="36" />
            <g className="net-names">
              <text x="156" y="118">VPC</text>
              <text x="216" y="188">AZ a</text>
              <text x="856" y="188">AZ b</text>
              <text x="830" y="80">IGW</text>
            </g>
          </svg>
          <div className="ambient">
            {arrivals.map(([x, y, at]) => (
              <span key={`${x}-${y}`} className="net-node" style={{ left: x, top: y, "--quando": at } as CSSProperties} />
            ))}
            {["a", "b", "c", "d"].map((route) => (
              <span key={route} data-route={route} className="spark net-packet" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
