import type { CSSProperties } from "react";

/** Medidor em traços, como um VU: acende até a fração do valor. O número ao lado diz a mesma coisa em texto. */
export function Ticks({ share, tone = "ink", className = "" }: { share: number; tone?: "ink" | "accent" | "alerta"; className?: string }) {
  return (
    <span aria-hidden="true" data-tone={tone} style={{ "--share": share } as CSSProperties} className={`ticks ${className}`}>
      <span />
    </span>
  );
}
