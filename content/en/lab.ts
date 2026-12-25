import type { Dictionary } from "../dictionary";
import { lab as pt, resultLine } from "../lab.ts";
import type { LabSnippet } from "../schema";

const READ_ONLY = "Read-only";
const CHANGES = "Makes changes, with -WhatIf";

/** Os trechos têm comentários e mensagens traduzidos. O código é o mesmo e passa pelos mesmos testes. */
const texts: Record<(typeof pt)[number]["slug"], Pick<LabSnippet, "title" | "problem" | "insight" | "file" | "impact">> = {
  "saude-da-maquina": {
    title: "Disk and memory health in a single reading",
    problem: "The ticket says “it is slow”, and replacing parts turns into guesswork.",
    insight:
      "Windows already keeps the SSD counters, the slots and both memory speeds. When a reading is missing, the output says it is missing instead of showing zero.",
    file: "en/machine-health.ps1",
    impact: READ_ONLY,
  },
  "uso-real-do-disco": {
    title: "The file that exists but takes up no disk",
    problem: "A file that is only in the cloud reports its full size and distorts any report.",
    insight:
      "Windows marks that file with three attributes. Testing the bits is enough to separate what takes up disk from what only shows in the folder.",
    file: "en/real-disk-usage.ps1",
    impact: READ_ONLY,
  },
  "desvio-do-relogio": {
    title: "Checking the clock when NTP is blocked",
    problem: "A clock more than five minutes off breaks Kerberos sign-in. And some networks block the NTP port.",
    insight:
      "Every HTTPS server reports the time in the Date header. The resolution is one second, enough to find the drift, not for fine synchronization.",
    file: "en/clock-drift.ps1",
    impact: READ_ONLY,
  },
  "gravacao-atomica": {
    title: "A report that is never read half-written",
    problem: "The collector comes by while the script is still writing, reads half a JSON and raises a false alert.",
    insight: "Write to a temporary file and swap it in at the end. Readers find the old version or the new one, never the incomplete one.",
    file: "en/atomic-write.ps1",
    impact: CHANGES,
  },
  "roteiro-com-ensaio": {
    title: "Offboarding in steps, with a dry run",
    problem: "Shutting down an account takes several screens and one right order. A skipped step only shows up weeks later.",
    insight: "The plan is explicit, -WhatIf shows each step without running it, and the first failure stops the rest.",
    file: "en/runbook-with-dry-run.ps1",
    impact: CHANGES,
  },
};

export const lab: Dictionary["lab"] = {
  page: {
    description: "Operations problems solved in PowerShell, with generic snippets tested on 5.1 and 7.",
    lead: "Problems that come up every day for anyone who looks after many machines, each one with a snippet of code to copy.",
    scope:
      "Everything works on PowerShell 5.1, which ships with Windows, and on 7. The snippets are generic and pass the same tests on both versions.",
    closing: {
      title: "Where these ideas come together",
      text: "The disk and hardware analysis tool uses several of them in a single file, with the full code on GitHub. At the end, it writes a line that the RMM can read:",
      resultNote: "Example from the tool’s README, in Portuguese, with the fictional machine PC01.",
    },
  },
  snippets: pt.map((item) => ({ ...item, ...texts[item.slug], runtime: "PowerShell 5.1 and 7" })),
  tool: {
    file: "en/machine-health.ps1",
    fileTitle: "Disk and memory health",
    codeNote:
      "This is a generic snippet with the core idea: reading disk and memory through the Windows counters. The full tool, with the scan and direct readings from the controller, is on GitHub.",
  },
  result: resultLine,
};
