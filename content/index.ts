import { approvalQueue, cases, forgeNote, forgeRates, promptGate, valueFlow } from "./cases.ts";
import { awsIntro, awsLabs, awsLabsNote, awsStudied, certifications } from "./certifications.ts";
import type { Dictionary } from "./dictionary";
import { advice, disk, folders, hardware, machine, reportNote, slots } from "./disk-report.ts";
import { diskTool, lab, labPage, resultLine } from "./lab.ts";
import { milestones, profile } from "./profile.ts";
import { marks } from "./sections.ts";
import { stack, stackIntro, stackLevels, stackLinks } from "./stack.ts";
import { pinNote } from "./suites.ts";
import { criteria, demoJobs, demoNote, outcomes, parts, replay, salaryCriterion, steps, surfaces } from "./trampo-demo.ts";
import { ui } from "./ui.ts";

/** O site em português, montado a partir dos arquivos de `content/`. O inglês está em `content/en/`. */
export const pt: Dictionary = {
  locale: "pt",
  ui,
  profile,
  milestones,
  marks,
  pins: pinNote,
  cases,
  gate: promptGate,
  queue: approvalQueue,
  flow: valueFlow,
  forge: { rates: forgeRates, note: forgeNote },
  certifications,
  aws: { intro: awsIntro, studied: awsStudied, labsNote: awsLabsNote, labs: awsLabs },
  stackIntro,
  stack: { levels: stackLevels, items: stack, links: stackLinks },
  surfaces,
  demo: { steps, parts, replay, criteria, salary: salaryCriterion, outcomes, jobs: demoJobs, note: demoNote },
  report: { machine, disk, hardware, slots, advice, folders, note: reportNote },
  lab: { page: labPage, snippets: lab, tool: diskTool, result: resultLine },
};
