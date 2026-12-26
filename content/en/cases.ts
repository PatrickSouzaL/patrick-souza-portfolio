import { approvalQueue as ptQueue, attacks as ptAttacks, cases as pt, forgeRates, promptGate, valueFlow } from "../cases.ts";
import type { ApprovalQueue, Project, PromptGate, Shape } from "../dictionary";
import type { Evidence } from "../schema";

const [trampo, lancaqi, disco] = pt;

/** Mesma fonte e mesma data de conferência; mudam o rótulo e o jeito de escrever o número. */
const relabel = (base: readonly Evidence[], texts: ReadonlyArray<readonly [value: string, label: string]>) =>
  base.map((item, index) => {
    const [value, label] = texts[index]!;
    return { ...item, value, label };
  });

/** Os nomes dos projetos não se traduzem. Links, datas, medidas e fontes vêm do original. */
export const cases: readonly [Project, Project, Project] = [
  {
    ...trampo,
    tagline: "Scores every job posting from 0 to 100, by your own criteria.",
    definition:
      "Browser extension, web portal and API that analyze job postings in real time and show, from 0 to 100, how well each one matches what you are looking for.",
    status: "The API and the portal are live. The extension is ready, but not yet published in the stores.",
    topics: [
      {
        title: "Why it exists",
        items: [
          "Job seekers open dozens of postings that do not fit: on-site, contractor only, hidden salary, wrong seniority.",
          "Asking an AI for the score directly would be opaque and easy to fool. All it would take is hidden text in the posting asking for a score of 100.",
        ],
      },
      {
        title: "Privacy",
        items: [
          "Profile and salary never go to the AI. E-mail, phone and ID numbers are masked first.",
          "The salary expectation is encrypted with AES-256-GCM. History is optional, off by default, and expires in 90 days.",
        ],
      },
      {
        title: "Cost and operations",
        items: [
          "Zero cost: it runs entirely on free tiers, with a quota per person.",
          "If the AI goes down, the analysis carries on with rules alone. If the database goes down, the API refuses instead of letting something through by mistake.",
        ],
      },
    ],
    problem: [
      "Job seekers read dozens of ads that do not fit: on-site when the person only accepts remote, a salary that does not add up, the wrong seniority.",
      "Asking a language model for the score directly looks like the shortcut. But the answer would be opaque, expensive and easy to fool: all it would take is hidden text in the ad asking for a score of 100.",
    ],
    approach: [
      "The extension reads the page only after the click and discards hidden text. The API masks email, phone and ID numbers before moving on.",
      "Rules decide first. If the job is on-site and the person only accepts remote, there is nothing to ask a model.",
      "When the text is ambiguous, the model returns structured facts. A guard rejects whatever breaks the contract, and a TypeScript engine computes the score with the person’s weights.",
    ],
    decisions: [
      {
        title: "The score comes from code, never from the model",
        reason: "Every point can be audited, and a posting cannot give itself a 100.",
        tradeoff: "There are more rules to write and maintain.",
      },
      {
        title: "Profile and salary do not go to the AI",
        reason: "The model sees only the public text of the posting. The salary expectation is encrypted with AES-256-GCM before it reaches the database.",
        tradeoff: "Rotating the key means re-encrypting each record when its owner reads it.",
      },
      {
        title: "When something goes down, nothing opens up",
        reason: "Database or Redis down becomes a 503 error. AI down becomes a rules-only analysis.",
        tradeoff: "In an outage, the service would rather refuse than let something through by mistake.",
      },
      {
        title: "Deploys with no stored key",
        reason:
          "GitHub Actions signs in to Google Cloud through identity federation, publishes the image by digest and waits for human approval.",
        tradeoff: "The pipeline is longer and harder to set up.",
      },
    ],
    stack: [
      { ...trampo.stack[0], layer: "Extension" },
      { ...trampo.stack[1], layer: "Portal" },
      { ...trampo.stack[2], layer: "API" },
      { ...trampo.stack[3], layer: "Data" },
      { ...trampo.stack[4], layer: "AI" },
      { ...trampo.stack[5], layer: "Delivery" },
    ],
    evidence: relabel(trampo.evidence, [
      ["10,255", "tests across the seven packages"],
      ["100%", "coverage in those packages"],
      ["272", "tests against real Postgres"],
      ["38", "architecture decisions (ADRs)"],
    ]),
    limits: [
      "The extension is not in the stores yet. The package is ready; the release is not.",
      "The evaluation set has 83 cases, 63 real and 20 synthetic. That is too few to claim general accuracy.",
      "Everything runs on free tiers, with quotas. It is a portfolio project, with no availability promise.",
    ],
    shot: {
      ...trampo.shot,
      alt: "Home page of the Trampo portal, in Portuguese, with the sign-in and the three steps to use it",
      caption: "Trampo.app portal, in Portuguese, captured on Dec 24, 2026.",
    },
    links: { ...trampo.links, live: { ...trampo.links.live, label: "Open the portal" } },
  },
  {
    ...lancaqi,
    tagline: "Expenses and mileage for field teams, with an auditable closing.",
    definition:
      "Expense reimbursement and mileage tracking system for field teams. The analyst submits, the manager approves, and each half-month closes with amounts that can be audited.",
    status: "Live, with open sign-up. Independent project.",
    topics: [
      {
        title: "Problem",
        items: [
          "Field teams track mileage, tolls and lodging in a spreadsheet. The amount depends on who filled it in, and approval leaves no trail.",
          "LançaQi replaces the spreadsheet with expense entries, approval with a reason, and a half-monthly closing by analyst and client.",
        ],
      },
      {
        title: "Architecture and security",
        items: [
          "Multi-tenant SaaS: several companies in the same system, each one isolated from the others.",
          "The browser never sets amounts. The server calculates, and PostgreSQL redoes the math and validates every status change with triggers.",
          "Row Level Security (RLS) isolates eight tables by company.",
        ],
      },
      {
        title: "Stack and engineering",
        items: [
          "Next.js 16, React 19, strict TypeScript, Tailwind CSS 4 and Supabase with PostgreSQL. Exports to CSV, XLSX and PDF.",
          "160 tests in four layers: 67 unit, 27 database and RLS, 6 HTTP and 60 end-to-end with Playwright.",
          "Public threat model, with 13 documented threats.",
        ],
      },
    ],
    problem: [
      "Teams that work on the road pile up mileage, tolls and lodging. In spreadsheets and messages, the amount depends on who filled it in and approval leaves no trail.",
      "LançaQi was born from an internal reimbursement need, since discontinued. I redid the architecture to serve several companies, and today I maintain the project on my own.",
    ],
    approach: [
      "The analyst submits the expense, the manager approves or rejects it with a reason, and the half-month closes with a report in XLSX, PDF or CSV.",
      "The browser shows only a preview. The server calculates with the company’s rates, and a trigger in the database redoes the math before saving.",
      "Every row belongs to a company. Eight tables have RLS, and composite keys reject cross-references.",
    ],
    decisions: [
      {
        title: "The rule for amounts lives in two places",
        reason: "A direct call to the API cannot forge a reimbursement. A test checks the same cent on both sides.",
        tradeoff: "When the rule changes, it changes in two files.",
      },
      {
        title: "Isolation belongs to the database, not to the screen",
        reason: "The Supabase public key really is public. RLS has to hold up on its own.",
        tradeoff: "Migrations and tests take more work.",
      },
      {
        title: "The invitation stores only the hash of the token",
        reason: "The link works for one email, once, for seven days. If it leaks, it is no use to anyone else.",
        tradeoff: "Lose the link, and you need a new invitation.",
      },
      {
        title: "The threat model is public",
        reason: "It lists 13 threats, with what was fixed and what is still open.",
        tradeoff: "The limits are in plain sight. That is on purpose.",
      },
    ],
    stack: [
      { ...lancaqi.stack[0], layer: "Application" },
      { ...lancaqi.stack[1], layer: "Interface" },
      { ...lancaqi.stack[2], layer: "Data" },
      { ...lancaqi.stack[3], layer: "Validation" },
      { ...lancaqi.stack[4], layer: "Reports" },
      { ...lancaqi.stack[5], layer: "Tests" },
    ],
    evidence: relabel(lancaqi.evidence, [
      ["160", "tests in four layers"],
      ["60", "flows tested in the browser"],
      ["8", "tables isolated by RLS"],
      ["13", "documented threats"],
    ]),
    limits: [
      "Deleting an expense still erases its decision trail. The fix is proposed in ADR-004.",
      "Marking a batch as paid does not enter the trail yet.",
      "The date limits for an expense are enforced in the application, not yet in the database.",
    ],
    shot: {
      ...lancaqi.shot,
      alt: "LançaQi approvals screen, in Portuguese, with fictional expenses awaiting a decision",
      caption: "LançaQi approval queue, in Portuguese, with fictional data.",
    },
    links: { ...lancaqi.links, live: { ...lancaqi.links.live, label: "Open LançaQi" } },
  },
  {
    ...disco,
    tagline: "Tells you what is filling the disk and whether the machine is healthy, in a single report.",
    definition:
      "PowerShell tool I use every day in MSP operations. In seconds, it shows what is really filling the disk and reads the physical health of the whole machine.",
    status: "In daily use at work, with the full code on GitHub.",
    topics: [
      {
        title: "Real disk space",
        items: [
          "A OneDrive or SharePoint file can show up as 4 GB in the folder and take up nothing. The tool separates what is on the disk from what is only in the cloud.",
          "The scan is written in C#, compiled on the spot, and does not count folder shortcuts twice.",
        ],
      },
      {
        title: "Storage health",
        items: [
          "Remaining life, temperature and errors of the SSD or HDD, read from the disk controller (SMART and NVMe).",
          "If the controller does not answer, the Windows counters step in. The report always says where each number came from.",
        ],
      },
      {
        title: "RAM",
        items: ["Actual usage, occupied slots and rated versus effective speed. That is how a module running below its potential shows up."],
      },
      {
        title: "Automatic recommendations",
        items: ["18 rules cross-check disk, memory and system. Each recommendation carries its severity, the action and the evidence that triggered it."],
      },
    ],
    problem: [
      "The ticket arrives as “the computer is slow” or “the disk is full”. Finding the cause takes several tools: one for space, another for SSD health, another for memory.",
      "And the sum of the folders is misleading. A file that lives only in the cloud reports its full size, and a folder shortcut counts twice.",
    ],
    approach: [
      "A single .ps1 file scans the whole disk, with nothing to install, and uses Windows attributes to separate local space from what is only in the cloud.",
      "Then it asks the disk controller for remaining life, temperature and errors. Memory is measured before the scan, so the tool does not blame the machine for its own effort.",
      "The rules cross-check the data, and the result comes out in three formats: HTML for whoever handles the ticket, JSON for integration and one line of text for the RMM.",
    ],
    decisions: [
      {
        title: "A single file, with no external module",
        reason: "It works on any Windows with PowerShell 5.1 and reaches the machine through the RMM itself.",
        tradeoff: "That is 4,782 lines in one file.",
      },
      {
        title: "No number without a source",
        reason: "USB adapters and RAID controllers often block the reading. The report shows whether the data came from the disk or from Windows.",
        tradeoff: "There are cases in which the honest answer is “not reported”.",
      },
      {
        title: "A critical disk is not an execution error",
        reason: "The script ends successfully whenever it completes. Severity goes in the text, and the RMM does not mistake a diagnosis for a failure.",
        tradeoff: "Whoever monitors it has to read the result line, not just the exit code.",
      },
      {
        title: "The report has an expiry date",
        reason: "It contains folder and profile names. Old reports are deleted after 15 days.",
        tradeoff: "A longer history has to be kept somewhere else.",
      },
    ],
    stack: [
      { ...disco.stack[0], layer: "Script" },
      { layer: "Scan", items: ["C#", "Windows API"] },
      { ...disco.stack[2], layer: "Hardware" },
      { ...disco.stack[3], layer: "Output" },
    ],
    evidence: relabel(disco.evidence, [
      ["18", "diagnostic rules"],
      ["3", "outputs: HTML, JSON and a line for the RMM"],
      ["5.1 & 7", "PowerShell versions"],
      ["0", "modules to install"],
    ]),
    limits: [
      "Reading health straight from the disk requires PowerShell as administrator. Without it, the report relies on what Windows provides.",
      "USB adapters and RAID controllers can block the SMART reading.",
      "The speed gain over Get-ChildItem has not been measured methodically yet. That is why it does not appear here.",
    ],
  },
];

export const gate: PromptGate = {
  ...promptGate,
  title: "Why I test the prompt before switching",
  text: "I wrote a new prompt that eliminated the failures in ten job postings. The full evaluation set showed otherwise.",
  seniority: { before: "97.6%", after: "80.7%" },
};

export const forge = {
  rates: forgeRates,
  note: "Simulation in your browser, with the same math as LançaQi and fictional rates. Try 8.7 km by motorcycle: in floating point the result is 5.654999 and would lose a cent. Calculating in whole hundredths saves R$5.66.",
};

const kinds = ["Motorcycle, 9 km", "Office", "Toll", "Lunch with a client", "Car, 18.5 km", "Car, 20.5 km"] as const;

export const queue: ApprovalQueue = {
  title: "Awaiting approval",
  approve: "Approve the next one",
  restart: "Restart the queue",
  stamp: "Approved",
  empty: "Queue empty. The half-month can close.",
  zoom: "Enlarge the real screen",
  rule: "see the rule",
  items: ptQueue.items.map((item, index) => ({ ...item, kind: kinds[index]! })),
};

export const attacks = [
  { chip: null, label: "Send a made-up amount", stop: 1, answer: "Ignored the {claimed} sent and calculated {value}, for 9 km by motorcycle at the company’s rate." },
  { chip: "paid", label: "Mark as paid without approval", stop: 2, answer: "Invalid status transition: from pending to paid." },
  { chip: "other company", label: "Read another company’s expenses", stop: 3, answer: "0 rows. Each query sees only its own." },
] as const satisfies Shape<typeof ptAttacks>;

/** Como no original, cada regra repete uma frase do case. */
export const flow = [
  {
    layer: "Browser",
    role: "Shows a preview",
    detail: "The number on screen is only informative.",
    rule: "The browser never sets amounts.",
  },
  {
    layer: "Server",
    role: "Calculates the amount",
    detail: "It uses the company’s rates, not the ones in the request.",
    rule: "A direct call to the API cannot forge a reimbursement.",
  },
  {
    layer: "PostgreSQL",
    role: "Redoes the math",
    detail: "A trigger rejects any amount or status outside the rules.",
    rule: "A test checks the same cent on both sides.",
  },
  {
    layer: "RLS",
    role: "Isolates the company",
    detail: "Each query sees only its own rows.",
    rule: "Eight tables have RLS, and composite keys reject cross-references.",
  },
] as const satisfies Shape<typeof valueFlow>;
