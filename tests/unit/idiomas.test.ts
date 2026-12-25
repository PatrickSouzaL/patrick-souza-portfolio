import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { en } from "../../content/en/index.ts";
import { pt } from "../../content/index.ts";

type Pair = readonly [path: string, portuguese: string, english: string];

/** Percorre os dois idiomas ao mesmo tempo e devolve os pares de texto. Chave, tamanho e valor que não é texto têm de ser iguais. */
function pairs(a: unknown, b: unknown, path = ""): Pair[] {
  if (typeof a === "string" && typeof b === "string") return [[path, a, b]];
  if (a === null || typeof a !== "object") {
    assert.equal(b, a, path);
    return [];
  }
  assert.ok(b && typeof b === "object", path);
  assert.deepEqual(Object.keys(b).sort(), Object.keys(a).sort(), path);
  return Object.entries(a).flatMap(([key, value]) => pairs(value, (b as Record<string, unknown>)[key], `${path}.${key}`));
}

/** O que é de cada idioma por definição: a sigla dele e o cartão de compartilhamento, que é uma imagem com texto. */
const own = [".locale", ".profile.card.src"];
const texts = pairs(pt, en).filter(([path]) => !own.includes(path));
/** Valor que o código usa como chave, e não como texto. */
const code = /\.(id|slug|tone|figure|host|user|who)$|\.links\.\d+\.\d$|\.(certifications|milestones)\.\d+\.kind$|\.levels\.\d$|\.breakdown\.\d+\.1$/;

test("idiomas: mesma estrutura, mesmos endereços, datas, identificadores e marcas de valor", () => {
  assert.ok(texts.length > 600, `${texts.length} textos`);
  for (const [path, a, b] of texts) {
    if (code.test(path)) assert.equal(b, a, path);
    if (/^(https:|\/|\d{4}-\d{2})/.test(a)) assert.equal(b, a, path);
    const marks = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
    assert.deepEqual(marks(b), marks(a), path);
  }
});

test("idiomas: a tradução não muda nenhum número", () => {
  const digits = (text: string) => (text.match(/\d[\d.,]*/g) ?? []).map((value) => value.replace(/\D/g, "")).sort();
  // Em inglês o mês é escrito por extenso, e o tamanho do texto da vaga muda com a língua.
  const month = /\d{2}\/\d{2}\/\d{4}/;
  for (const [path, a, b] of texts) if (!month.test(a)) assert.deepEqual(digits(b), digits(a), `${path}\n${a}\n${b}`);
});

test("idiomas: o inglês não tem sobra de português", () => {
  const names = /https:\S+|\.com\b|Análise de disco e hardware|LançaQi|Sólides|Centro Universitário Newton Paiva|Hype Tecnologia|Português/g;
  const leftover = /[ãõçáéíóúâêôà]|\b(de|da|das|dos|para|com|uma|você|seus?|suas?|pelo|pela|ou|vagas?|nota)\b/i;
  for (const [path, , b] of texts) if (!code.test(path)) assert.doesNotMatch(b.replace(names, ""), leftover, path);
});

test("idiomas: nos trechos de PowerShell só mudam comentário e mensagem", () => {
  const read = (file: string) => readFileSync(new URL(`../../content/lab/${file}`, import.meta.url), "utf8");
  // Sem comentário, texto entre aspas e espaço sobra o código, e ele tem de ser o mesmo.
  const bare = (file: string) => read(file).replace(/<#[\s\S]*?#>/g, "").replace(/^\s*#.*$/gm, "").replace(/'[^']*'|"[^"\n]*"/g, '""').replace(/\s+/g, " ");
  pt.lab.snippets.forEach((item, index) => {
    const { file } = en.lab.snippets[index]!;
    assert.equal(bare(file), bare(item.file), file);
    assert.ok(read(file).startsWith("\uFEFF"), `${file}: sem BOM, o PowerShell 5.1 lê o acento errado`);
    assert.doesNotMatch(read(file), /[ãõçáéíóúâêôà]/i, file);
  });
});
