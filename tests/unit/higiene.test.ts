import assert from "node:assert/strict";
import { test } from "node:test";
import { contact } from "../../content/contact.ts";
import { imageMetadata, leaksLocalName, leaksPhone, localNames, scanCommit, scanServed, scanText } from "../../scripts/higiene.mjs";

const FAKE = "5511987654321";
/** No lugar da lista privada, que não existe no repositório. */
const secret: Array<[string, RegExp]> = [["termo privado", /produto fict[ií]cio/i]];

test("telefone: acha o número com qualquer pontuação, com ou sem DDI", () => {
  for (const text of ["5511987654321", "+55 (11) 98765-4321", "11 98765.4321", "tel 987654321", "wa.me/5511987654321"]) {
    assert.ok(leaksPhone(text, FAKE), text);
  }
  for (const text of ["98765432", "1987654321999", "10.784 testes", "v9.8.2"]) assert.ok(!leaksPhone(text, FAKE), text);
});

test("telefone: só a forma embaralhada passa em content/contact.ts", () => {
  assert.deepEqual(scanText("content/contact.ts", `phone: { payload: "${contact.phone.payload}" }`), []);
  assert.equal(scanText("content/contact.ts", 'phone: "(11) 91234-5678"').length, 1);
});

test("pega segredo, máquina, rede interna, tenant, certificado e termo da lista privada", () => {
  const samples: Array<[string, string]> = [
    ["token", `const t = "eyJhbGciOiJIUzI1NiIsInR5cCI6.eyJzdWIiOiIxMjM0NTY3ODkw"`],
    ["chave", "AKIAIOSFODNN7EXAMPLE"],
    ["caminho", "C:\\Users\\fulano\\Desktop"],
    ["rede", "ping 192.168.0.10"],
    ["tenant", "https://empresa.sharepoint.com/sites/ti"],
    ["certificado", "código 0123456789abcdef0123456789abcdef"],
    ["whatsapp", "https://wa.me/5511900000000"],
    ["lista privada", "Usamos o Produto Fictício aqui"],
    ["e-mail", contact.email],
  ];
  for (const [name, text] of samples) assert.equal(scanText("app/page.tsx", text, secret).length > 0, true, name);
  // A própria trava só escapa dos padrões que ela descreve.
  assert.equal(scanText("scripts/higiene.mjs", "AKIAIOSFODNN7EXAMPLE", secret).length, 0);
  assert.equal(scanText("scripts/higiene.mjs", "produto fictício", secret).length, 1);
});

test("não acusa o que é legítimo", () => {
  const legit = ["C:\\Temp", "C:\\Users\\Analista\\Downloads", "WKSTN-LAB-01", "ana@contoso.com", "PC01", "2026-12-24", "3d3c42e5aac5ba805825da76410c181273ba90b1"];
  for (const text of legit) {
    assert.deepEqual(scanText("app/page.tsx", text), [], text);
  }
});

test("nome da máquina e do usuário: pega em qualquer caixa, ignora o que já é público", () => {
  const names = localNames(["NOTE-FICTICIO-07", "ficticio.usuario", "Patrick", "pc"]);
  assert.deepEqual(names, ["note-ficticio-07", "ficticio.usuario"]);
  assert.ok(leaksLocalName("relatório de Note-Ficticio-07", names));
  assert.ok(!leaksLocalName("WKSTN-LAB-01, CORP\\Analista, Patrick Souza", names));
});

test("página servida: sem telefone, tenant, caminho local ou termo da lista privada", () => {
  assert.deepEqual(scanServed("a.html", "<p>WKSTN-LAB-01, C:\\Users\\Analista</p>"), []);
  for (const text of ["empresa.sharepoint.com", "C:\\Users\\fulano\\x", "produto fictício", 'href="https://wa.me/55"']) {
    assert.ok(scanServed("a.html", text, secret).length > 0, text);
  }
});

test("commit: só o dono assina, sem coautor nem assinatura de terceiro", () => {
  const owner = `1+${contact.github.split("/").at(-1)}@users.noreply.github.com`;
  const other = "alguem@exemplo.com";
  const message = "feat: página do lab";
  assert.ok(!scanCommit({ author: owner, committer: owner, message }, secret));
  assert.ok(!scanCommit({ author: contact.email, committer: "noreply@github.com", message }, secret));
  assert.ok(scanCommit({ author: other, committer: owner, message }, secret));
  assert.ok(scanCommit({ author: owner, committer: other, message }, secret));
  for (const extra of ["Co-Authored-By: alguém", "Signed-off-by: alguém", "Feito com produto fictício"]) {
    assert.ok(scanCommit({ author: owner, committer: owner, message: `${message}\n\n${extra}` }, secret), extra);
  }
});

test("imagem com EXIF é recusada", () => {
  const chunk = (name: string) => Buffer.concat([Buffer.from(name), Buffer.from([2, 0, 0, 0]), Buffer.from("ab")]);
  const webp = (...names: string[]) => Buffer.concat([Buffer.from("RIFF\0\0\0\0WEBP"), ...names.map(chunk)]);
  assert.deepEqual(imageMetadata(webp("VP8 ")), []);
  assert.deepEqual(imageMetadata(webp("VP8 ", "EXIF")), ["EXIF"]);
});
