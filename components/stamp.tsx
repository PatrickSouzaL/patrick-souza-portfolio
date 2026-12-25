/** Carimbo de aprovação. O verde aqui é situação: só aparece no que foi mesmo aprovado. */
export function Stamp({ children, className = "" }: { children: string; className?: string }) {
  return <span className={`stamp ${className}`}>{children}</span>;
}
