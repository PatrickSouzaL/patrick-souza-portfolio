import type { Dictionary } from "../dictionary";
import { attacks, cases, flow, forge, gate, queue } from "./cases.ts";
import { aws, certifications } from "./certifications.ts";
import { report } from "./disk-report.ts";
import { lab } from "./lab.ts";
import { milestones, profile } from "./profile.ts";
import { marks } from "./sections.ts";
import { stack, stackIntro } from "./stack.ts";
import { demo, surfaces } from "./trampo-demo.ts";
import { ui } from "./ui.ts";

/**
 * O site em inglês. Traduz só o texto: número, data, fonte, link e pontuação vêm dos arquivos em português, para não
 * haver duas versões do mesmo fato. O teste de paridade está em `tests/unit/idiomas.test.ts`.
 */
export const en: Dictionary = {
  locale: "en",
  ui,
  profile,
  milestones,
  marks,
  pins: { wide: "One per pin in the 3D relief.", phone: "Four per pin in the relief." },
  cases,
  gate,
  queue,
  flow,
  attacks,
  forge,
  certifications,
  aws,
  stackIntro,
  stack,
  surfaces,
  demo,
  report,
  lab,
};
