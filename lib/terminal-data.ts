import { contact } from "@/content/contact";
import type { Dictionary } from "@/content/dictionary";
import type { CommandId, StackLevel } from "@/content/schema";
import { fill } from "./fill";
import { localPath } from "./locale";

export interface TerminalLine {
  text: string;
  href?: string;
}

export type TerminalData = Record<Exclude<CommandId, "help" | "clear">, readonly TerminalLine[]>;

/** Tudo o que o terminal sabe dizer, montado no build. Ele não consulta nada depois disso. */
export function terminalData({ locale, profile, cases, certifications, aws, lab, stack, ui }: Dictionary): TerminalData {
  const text = ui.terminal;
  const namesIn = (level: StackLevel) =>
    stack.items.filter((item) => item.levels.includes(level)).map((item) => item.name).join(", ");

  return {
    whoami: [
      { text: `${profile.name}. ${profile.role}, ${profile.employer}.` },
      { text: `${profile.location}.` },
      ...profile.intro.map((line) => ({ text: line })),
    ],
    cases: cases.flatMap((item) => [{ text: item.name, href: localPath(locale, `/cases/${item.slug}`) }, { text: item.tagline }]),
    certs: [
      ...certifications.map((item) =>
        item.kind === "verificada" ? { text: fill(text.verified, { name: item.name }), href: item.verifyUrl } : { text: `${item.name}, ${item.issuer}` },
      ),
      { text: fill(text.labs, { names: aws.labs.map((group) => group.title).join(", ") }) },
    ],
    lab: lab.snippets.map((item) => ({ text: item.title, href: localPath(locale, `/lab#${item.slug}`) })),
    stack: [{ text: fill(text.production, { names: namesIn("producao") }) }, { text: fill(text.studying, { names: namesIn("aprofundando") }) }],
    contact: [
      { text: "LinkedIn", href: contact.linkedin },
      { text: "GitHub", href: contact.github },
      { text: contact.email, href: `mailto:${contact.email}` },
      { text: text.phone, href: localPath(locale, "/#contato") },
    ],
  };
}
