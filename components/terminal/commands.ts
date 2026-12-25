import type { Ui } from "@/content/dictionary";
import type { CommandId } from "@/content/schema";
import { fill } from "../../lib/fill.ts";
import type { TerminalData, TerminalLine } from "@/lib/terminal-data";

export const MAX_INPUT = 64;

export type TerminalText = Ui["terminal"];

export type Result = { kind: "lines"; lines: readonly TerminalLine[] } | { kind: "clear" };

/** A lista de comandos é a mesma em qualquer idioma: só a explicação de cada um muda. */
export const commandsIn = ({ hints }: TerminalText) => Object.keys(hints) as CommandId[];

/** Lista fechada: o texto digitado só serve de chave. Nada dele é executado nem vira endereço. */
export function run(input: string, data: TerminalData, text: TerminalText): Result {
  const name = input.slice(0, MAX_INPUT).trim().toLowerCase();
  const isCommand = (value: string): value is CommandId => Object.hasOwn(text.hints, value);
  if (!isCommand(name)) return { kind: "lines", lines: [{ text: fill(text.unknown, { name }) }, { text: text.help }] };
  if (name === "clear") return { kind: "clear" };
  if (name === "help") return { kind: "lines", lines: commandsIn(text).map((id) => ({ text: `${id.padEnd(9)} ${text.hints[id]}` })) };
  return { kind: "lines", lines: data[name] };
}
