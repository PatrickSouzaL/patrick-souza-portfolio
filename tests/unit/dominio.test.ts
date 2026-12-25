import assert from "node:assert/strict";
import { test } from "node:test";
import { fields, layoutPins } from "../../components/field/terrain.ts";
import { commandsIn, MAX_INPUT, run } from "../../components/terminal/commands.ts";
import { approvalQueue, cases, promptGate } from "../../content/cases.ts";
import { certifications } from "../../content/certifications.ts";
import { contact } from "../../content/contact.ts";
import { disk, folders, hardware } from "../../content/disk-report.ts";
import { ui as en } from "../../content/en/ui.ts";
import { milestones } from "../../content/profile.ts";
import { marks } from "../../content/sections.ts";
import { stack } from "../../content/stack.ts";
import { PHONE_SHARE, suites, totalTests } from "../../content/suites.ts";
import { demo as enDemo } from "../../content/en/trampo-demo.ts";
import { criteria, demoJobs, dimensionNames, report } from "../../content/trampo-demo.ts";
import { ui as pt } from "../../content/ui.ts";
import { formatCents, formatCount, formatDate, formatDay, formatGb, formatMonth } from "../../lib/format.ts";
import { decodePhone, encodePhone, formatPhone } from "../../lib/phone.ts";
import { naiveCents, reimbursementCents } from "../../lib/reimbursement.ts";
import { FATAL, rateJob, type Settings, startingSettings, summarize } from "../../lib/scoring.ts";
import { squarify } from "../../lib/squarify.ts";
import type { TerminalData } from "../../lib/terminal-data.ts";
import { timeline } from "../../lib/timeline.ts";

const FAKE = "5511900000000";
const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);
const near = (a: number, b: number) => Math.abs(a - b) < 0.005;

test("telefone: ida e volta, sem dígito na forma embaralhada", () => {
  assert.equal(decodePhone(encodePhone(FAKE)), FAKE);
  assert.doesNotMatch(encodePhone(FAKE), /\d/);
  assert.doesNotMatch(contact.phone.payload, /\d/);
  assert.match(decodePhone(contact.phone.payload), /^55\d{10,11}$/);
  assert.match(formatPhone(FAKE), /11/);
});

for (const [locale, tag] of [["pt", "pt-BR"], ["en", "en-US"]] as const) {
  test(`números e datas (${tag}): o formato feito à mão é igual ao do Intl`, () => {
    const same = (value: number, options: Intl.NumberFormatOptions) => value.toLocaleString(tag, options);
    for (const value of [0, 7, 999, 1000, totalTests, 1234567]) assert.equal(formatCount(value, locale), same(value, {}));
    for (const value of [0, 1024.5, disk.localGb, disk.totalGb, ...folders.map((folder) => folder.gb)])
      assert.equal(formatGb(value, locale), `${same(value, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} GB`);
    for (const cents of [0, 5, 123456789, ...approvalQueue.items.map((item) => item.cents)])
      assert.equal(formatCents(cents, locale), same(cents / 100, { style: "currency", currency: "BRL" }));
    for (const date of ["2026-12-24", "2026-01-05"] as const) {
      const when = (options: Intl.DateTimeFormatOptions) => new Date(date).toLocaleDateString(tag, { timeZone: "UTC", ...options });
      assert.equal(formatDate(date, locale), when(locale === "pt" ? {} : { dateStyle: "medium" }));
      assert.equal(formatDay(date, locale), when({ day: "2-digit", month: locale === "pt" ? "2-digit" : "short" }).replace(" 05", " 5"));
    }
    assert.equal(formatMonth("2025-09", locale), locale === "pt" ? "set 2025" : "Sep 2025");
    assert.equal(formatMonth("atual", locale), locale === "pt" ? "hoje" : "present");
  });
}

test("reembolso: centésimos inteiros não perdem o centavo do ponto flutuante", () => {
  assert.equal(reimbursementCents(8.7, 65), 566);
  assert.equal(naiveCents(8.7, 65), 565);
  assert.equal(reimbursementCents(0, 65), 0);
  assert.equal(reimbursementCents(20.5, 120), 2460);
});

for (const [name, share] of [["wide", 1], ["phone", PHONE_SHARE]] as const) {
  test(`relevo (${name}): testes por pino = ${share}, sem sobreposição, e a borda some por completo`, () => {
    assert.equal(totalTests, 10_784);
    const total = totalTests / share;
    const pins = layoutPins(total, fields[name]);
    assert.ok(Number.isInteger(total));
    assert.equal(pins.count, total);
    const cells = Array.from({ length: pins.count }, (_, i) => [pins.cell[i * 2]!, pins.cell[i * 2 + 1]!] as const);
    assert.equal(new Set(cells.map(String)).size, pins.count);
    cells.forEach(([x, z], i) => {
      const fade = pins.fade[i]!;
      assert.ok(fade >= 0 && fade <= 1);
      if (Math.hypot(x / (pins.width / 2), z / (pins.depth / 2)) > 0.99) assert.ok(fade < 0.02, `pino visível na borda: ${fade}`);
    });
    assert.ok(pins.fade.filter((fade) => fade > 0.95).length > total / 4, "o miolo continua cheio");
  });
}

test("treemap: a área de cada bloco é proporcional e nada sai da moldura", () => {
  const values = [6, 6, 4, 3, 2, 2, 1];
  const rects = squarify(values, { x: 0, y: 0, w: 6, h: 4 });
  assert.equal(rects.length, values.length);
  rects.forEach((rect, i) => {
    assert.ok(Math.abs(rect.w * rect.h - values[i]!) < 1e-9);
    assert.ok(rect.x >= -1e-9 && rect.y >= -1e-9 && rect.x + rect.w <= 6 + 1e-9 && rect.y + rect.h <= 4 + 1e-9);
  });
});

test("relatório de exemplo: as somas fecham", () => {
  assert.ok(near(sum(folders.map((folder) => folder.gb)), disk.localGb));
  for (const folder of folders) assert.ok(near(sum(folder.children.map((child) => child.gb)), folder.gb), folder.name);
  assert.ok(near(disk.usedGb + disk.freeGb, disk.totalGb));
  assert.ok(disk.localGb < disk.usedGb && disk.localGb + disk.cloudGb > disk.totalGb);
  assert.equal(((disk.freeGb / disk.totalGb) * 100).toFixed(1), "12.9");
  assert.deepEqual(folders.map((folder) => folder.gb), folders.map((folder) => folder.gb).sort((a, b) => b - a));
});

test("relatório de exemplo: o medidor mostra o mesmo número que o texto", () => {
  for (const item of hardware) {
    const [lead] = item.readings;
    assert.equal(`${Math.round((lead.share ?? 0) * 100)}%`, lead.value, item.name);
  }
});

test("seções: numeradas em ordem, sem pulo", () => {
  assert.deepEqual(Object.values(marks).map((mark) => mark.number), Object.keys(marks).map((_, index) => String(index + 1).padStart(2, "0")));
});

test("prévia do Trampo.app: os pontos somam a nota, e a armadilha está no texto", () => {
  for (const job of demoJobs) {
    assert.equal(sum(job.breakdown.map(([, , points]) => points)), job.score, job.id);
    // Todo critério da tela acende em uma linha da conta.
    const counted = new Set<string>(job.breakdown.map(([dimension]) => dimension));
    for (const item of criteria) assert.ok(counted.has(item.dimension), `${job.id}: ${item.name}`);
  }
  const trapped = demoJobs.find((job) => "trap" in job);
  assert.ok(trapped && trapped.text.includes(trapped.trap));
});

test("nota do Trampo.app: com os critérios de partida, a conta da página é a que o produto fez", () => {
  for (const [index, job] of demoJobs.entries()) {
    const result = rateJob(job.facts, startingSettings);
    assert.equal(result.score, job.score, job.id);
    assert.deepEqual(result.lines.map(({ dimension, outcome, points }) => [dimension, outcome, points]), job.breakdown, job.id);
    assert.equal(summarize(dimensionNames, report, result), job.summary, job.id);
    assert.equal(summarize(enDemo.dimensions, enDemo.report, result), enDemo.jobs[index]!.summary, job.id);
  }
});

test("nota do Trampo.app: mexer nos critérios segue as regras do produto", () => {
  const [match, trap, outside] = demoJobs;
  const rate = (job: { facts: Parameters<typeof rateJob>[0] }, changes: Partial<Settings>) => rateJob(job.facts, { ...startingSettings, ...changes });
  const points = (result: ReturnType<typeof rateJob>, dimension: string) => result.lines.find((line) => line.dimension === dimension)?.points;

  // Eliminatório não atendido: tira 30 e a nota não passa de 20, por melhor que seja o resto.
  const fatal = rate(match, { contract: { accepts: [false, true], level: FATAL } });
  assert.deepEqual([fatal.score, fatal.band, fatal.fatal, points(fatal, "contrato")], [20, "foge", true, -30]);
  assert.deepEqual(fatal.against, ["contrato"]);
  // Ponderado não atendido: só deixa de somar.
  assert.equal(points(rate(match, { contract: { accepts: [false, true], level: 3 } }), "contrato"), 0);
  // Ignorar tira o critério da base, e o resto passa a valer mais.
  const free = rate(match, { salary: { accepts: [], level: 0 } });
  assert.equal(points(free, "salario"), 0);
  assert.ok(free.score > match.score);
  // Um degrau acima do aceito é parcial; com a stack em dia, não perde ponto.
  const step = { accepts: [true, false, false], level: 6 };
  assert.equal(rate(match, { seniority: step }).lines.find((line) => line.dimension === "senioridade")?.outcome, "Atende em parte");
  assert.ok(points(rate(match, { seniority: step }), "senioridade")! > 0);
  // Tudo abaixo do aceito pesa mesmo quando o critério só tem peso.
  assert.equal(points(rate(match, { seniority: { accepts: [false, false, true], level: 2 } }), "senioridade"), -30);
  // Aceitar presencial salva a vaga que era eliminada.
  assert.equal(rate(outside, { model: { accepts: [true, true, true], level: FATAL } }).fatal, false);
  // Quem não procura PowerShell recupera os 15 pontos que ele tirava.
  assert.equal(points(rate(trap, { must: { accepts: [false, true], level: 6 } }), "stack")! > 0, true);
  // Em qualquer combinação, a nota é a soma das linhas, dentro da régua.
  for (const job of demoJobs) {
    for (let level = 0; level <= FATAL; level += 1) {
      const result = rate(job, { model: { accepts: [true, false, false], level }, city: { accepts: [true], level }, contract: { accepts: [true, true], level } });
      const total = Math.min(Math.max(sum(result.lines.map((line) => line.points)), 0), 100);
      assert.equal(result.score, result.fatal ? Math.min(total, 20) : total);
    }
  }
});

test("números dos projetos: o texto acompanha a contagem das suítes", () => {
  const count = (project: string, except: string[] = []) =>
    sum(suites.filter((suite) => suite.project === project && !except.includes(suite.id)).map((suite) => suite.count));
  const value = (slug: string, label: string) =>
    cases.find((item) => item.slug === slug)?.evidence.find((item) => item.label.includes(label))?.value;
  assert.equal(value("trampo-app", "sete pacotes"), count("trampo", ["db", "e2e"]).toLocaleString("pt-BR"));
  assert.equal(value("trampo-app", "Postgres real"), String(suites.find((suite) => suite.id === "db")?.count));
  assert.equal(value("lancaqi", "quatro camadas"), String(count("lancaqi")));
});

test("linha do tempo: do mais novo para o mais antigo, sem salto", () => {
  const items = timeline(milestones, certifications);
  const starts = items.map((item) => item.start);
  assert.deepEqual(starts, [...starts].sort().reverse());
  assert.equal(new Set(starts).size, starts.length);
  for (const item of items) if (item.end && item.end !== "atual") assert.ok(item.end > item.start, item.title);
});

test("stack: as dez tecnologias pedidas, cada uma com uso e objetivo", () => {
  const names = stack.map((item) => item.name).join(" ");
  for (const name of ["Docker", "Kubernetes", "Terraform", "Observabilidade", "Linux", "GitHub Actions", "PowerShell", "AWS", "Next.js", "PostgreSQL"]) {
    assert.ok(names.includes(name), name);
  }
  for (const item of stack) assert.ok(item.use.length > 20 && item.goal.length > 20 && item.levels.length > 0, item.name);
});

test("figura do prompt: as recusas cabem no conjunto e passam do limite", () => {
  assert.equal(promptGate.full.total, 83);
  assert.equal(promptGate.full.refusedAt.length, 6);
  assert.ok(promptGate.full.refusedAt.every((position) => position >= 1 && position <= 83));
  assert.ok(promptGate.full.refusedAt.length > promptGate.full.limit);
});

const line = [{ text: "ok" }];
const data: TerminalData = { whoami: line, cases: line, certs: line, lab: line, stack: line, contact: line };

for (const [language, { terminal: text }, unknown] of [["português", pt, "Comando não encontrado"], ["inglês", en, "Command not found"]] as const) {
  test(`terminal em ${language}: todos os comandos respondem`, () => {
    assert.deepEqual(commandsIn(text), ["help", ...Object.keys(data), "clear"]);
    for (const id of commandsIn(text)) assert.ok(run(` ${id.toUpperCase()} `, data, text));
    assert.equal(run("clear", data, text).kind, "clear");
  });

  test(`terminal em ${language}: nada fora da lista é executado`, () => {
    for (const input of ["__proto__", "constructor", "toString", "hasOwnProperty", "help; whoami", "<img src=x>", "javascript:alert(1)"]) {
      const result = run(input, data, text);
      assert.ok(result.kind === "lines" && result.lines[0]?.text.startsWith(unknown), input);
      assert.ok(result.kind === "lines" && result.lines.every((item) => item.href === undefined));
    }
    const long = run("a".repeat(5000), data, text);
    assert.ok(long.kind === "lines" && long.lines[0]!.text.length < MAX_INPUT + 30);
  });
}
