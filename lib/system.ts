import type { FieldSignals } from "@/components/field/engine";
import type { SceneName, Vec3 } from "@/components/field/scenes";

/**
 * O sistema por trás da página. Uma ação em qualquer seção é um acontecimento só: muda o que está na tela, chega ao
 * fundo vivo como sinal e aparece na barra de estado como aviso. Quem emite não conhece quem ouve.
 */
type Name = keyof FieldSignals;
type SignalListener = <N extends Name>(name: N, value: FieldSignals[N]) => void;

const signals = new Set<SignalListener>();
const notices = new Set<(text: string) => void>();
/** O último valor do que é estado, e não acontecimento: o fundo pode chegar depois da primeira interação. */
const kept = new Map<Name, FieldSignals[Name]>();
const LASTING: ReadonlySet<Name> = new Set<Name>(["score", "focus", "seek", "zone", "hot", "trail", "reveal", "orbit", "veil"]);

export function signal<N extends Name>(name: N, ...[value]: FieldSignals[N] extends undefined ? [] : [FieldSignals[N]]) {
  if (LASTING.has(name)) kept.set(name, value as FieldSignals[N]);
  for (const listener of signals) listener(name, value as FieldSignals[N]);
}

export function onSignal(listener: SignalListener) {
  signals.add(listener);
  for (const [name, value] of kept) listener(name, value as never);
  return () => void signals.delete(listener);
}

/** Um aviso curto na barra de estado. */
export function notice(text: string) {
  for (const listener of notices) listener(text);
}

export function onNotice(listener: (text: string) => void) {
  notices.add(listener);
  return () => void notices.delete(listener);
}

/** Rótulos presos às peças do fundo: quem se inscreve diz os pontos da formação e recebe onde eles estão na tela. */
export interface Tracker {
  scene: SceneName;
  points: readonly Vec3[];
  /** `x`, `y` e pixels por unidade de cada ponto, em fila, e quanto a peça está em cena, de 0 a 1. */
  paint: (places: Float32Array, shown: number) => void;
}

export const trackers = new Set<Tracker>();

/** Quantos pinos do relevo estão acesos, de 0 a 1. Só é contado enquanto a abertura está na tela. */
const counters = new Set<(share: number) => void>();

export function countLit(share: number) {
  for (const listener of counters) listener(share);
}

export function onLit(listener: (share: number) => void) {
  counters.add(listener);
  return () => void counters.delete(listener);
}
