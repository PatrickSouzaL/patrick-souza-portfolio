// Barra o que não pode chegar a um repositório público. Roda no computador e no CI.
//   node scripts/higiene.mjs           arquivos versionáveis e histórico do Git
//   node scripts/higiene.mjs --build   também o que o build vai servir
// Mostra só arquivo, linha e motivo. O valor encontrado nunca é impresso: o log do CI é público.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { hostname, userInfo } from "node:os";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { contact } from "../content/contact.ts";
import { profile } from "../content/profile.ts";
import { decodePhone } from "../lib/phone.ts";

const FORBIDDEN_FILE =
  /^(inbox|assets)\/|(^|\/)\.env(?!\.example$)|(^|\/)settings\.local\.json$|\.(pem|key|p12|pfx|pdf|tex|docx?|xlsx|csv|zip|log|bak)$/i;

const PATTERNS = [
  ["token JWT", /eyJ[\w-]{20,}\.[\w-]{20,}/],
  ["chave de API", /\b(?:gh[pousr]_\w{30,}|github_pat_\w{30,}|(?:AKIA|ASIA)[0-9A-Z]{16}|AIza[\w-]{35}|sk-[\w-]{24,}|sb_secret_\w+)/],
  ["chave privada", /BEGIN [A-Z ]*PRIVATE KEY/],
  ["conexão com senha", /postgres(?:ql)?:\/\/[^:/@\s]+:[^@\s]+@/],
  // `Analista` é a pessoa fictícia dos exemplos. Qualquer outro perfil pode ser real.
  ["caminho de máquina local", /[A-Za-z]:[\\/]+Users[\\/]+(?!(?:Analista|Public)\b)\w|\/(?:home|Users)\/[a-z][\w.-]+\//],
  ["IP interno", /\b(?:10\.\d{1,3}|192\.168|172\.(?:1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}\b/],
  ["tenant corporativo", /[\w-]+\.(?:onmicrosoft|sharepoint)\.com/i],
  ["telefone", /\(\d{2}\)\s?9?\d{4}[-\s]?\d{4}\b|\+55[\s\d()-]{10,}|wa\.me\/\d|tel:\+?\d/],
  ["código de certificado", /\b[0-9a-f]{32}\b/],
];

/**
 * Termos que não podem ser publicados nem aqui: escrever a lista neste arquivo já seria publicar. Ela mora em uma pasta
 * fora do Git, no formato `{ "motivo": "expressão regular" }`. Onde a pasta não existe, como no CI, valem os padrões acima.
 */
const PRIVATE_LIST = "inbox/higiene.json";
const PRIVATE = existsSync(PRIVATE_LIST)
  ? Object.entries(JSON.parse(readFileSync(PRIVATE_LIST, "utf8"))).map(([name, source]) => [name, new RegExp(source, "i")])
  : [];

/** A trava e o teste dela trazem amostras do que procuram. */
const SELF = /^(scripts\/higiene\.mjs|tests\/unit\/higiene\.test\.ts)$/;
const LOCKFILE = /^package-lock\.json$/;

const phone = decodePhone(contact.phone.payload);

/** O que identifica quem publica de propósito. Não pode virar alarme. */
const PUBLIC = [profile.name, contact.email, contact.github, contact.linkedin].join(" ").toLowerCase();

/**
 * Nome desta máquina e do usuário logado, lidos na hora: assim a trava conhece os valores sem que eles
 * apareçam aqui. No CI seriam os do servidor de testes, então não contam.
 */
export function localNames(names = process.env.CI ? [] : [hostname(), userInfo().username]) {
  return names.map((name) => name.toLowerCase()).filter((name) => name.length > 5 && !PUBLIC.includes(name));
}

export function leaksLocalName(text, names = localNames()) {
  const lower = text.toLowerCase();
  return names.some((name) => lower.includes(name));
}

/** O número real, com qualquer pontuação e com ou sem DDI. */
export function leaksPhone(text, digits = phone) {
  const spaced = [...digits.slice(4)].join("[\\s().-]*");
  return new RegExp(`(?<!\\d)(?:\\d{0,2}[\\s().-]*\\d{2}[\\s().-]*)?${spaced}(?!\\d)`).test(text);
}

export function scanText(path, text, secret = PRIVATE) {
  const patterns = [...(SELF.test(path) ? [] : PATTERNS), ...secret];
  const found = [];
  text.split("\n").forEach((line, index) => {
    const at = `${path}:${index + 1}`;
    if (leaksPhone(line)) found.push(`${at}: telefone do contato em texto puro`);
    if (leaksLocalName(line)) found.push(`${at}: nome desta máquina ou do usuário local`);
    if (LOCKFILE.test(path)) return;
    for (const [name, pattern] of patterns) if (pattern.test(line)) found.push(`${at}: ${name}`);
    if (path !== "content/contact.ts" && line.includes(contact.email)) found.push(`${at}: e-mail fora de content/contact.ts`);
  });
  return found;
}

/** EXIF, XMP ou texto embutido em imagem pública. */
export function imageMetadata(bytes) {
  const tag = (at) => bytes.toString("latin1", at, at + 4);
  const chunks = [];
  if (tag(0) === "RIFF") {
    for (let at = 12; at + 8 <= bytes.length; ) {
      const size = bytes.readUInt32LE(at + 4);
      chunks.push(tag(at));
      at += 8 + size + (size % 2);
    }
  } else if (tag(1).startsWith("PNG")) {
    for (let at = 8; at + 8 <= bytes.length; at += 12 + bytes.readUInt32BE(at)) chunks.push(tag(at + 4));
  }
  return chunks.filter((chunk) => ["EXIF", "XMP ", "eXIf", "tEXt", "iTXt", "zTXt"].includes(chunk));
}

/** O que o navegador recebe: página, dados e script. */
export function scanServed(name, text, secret = PRIVATE) {
  const found = [];
  if (leaksPhone(text)) found.push(`${name}: telefone do contato em texto puro`);
  if (leaksLocalName(text)) found.push(`${name}: nome desta máquina ou do usuário local`);
  if (/\.html$/.test(name) && /wa\.me|tel:/.test(text)) found.push(`${name}: link de telefone no HTML estático`);
  for (const [label, pattern] of [...PATTERNS, ...secret]) {
    if (label !== "código de certificado" && pattern.test(text)) found.push(`${name}: ${label}`);
  }
  return found;
}

/** O endereço de quem publica: o do contato ou o `noreply` que o GitHub dá à conta. */
function isOwner(email) {
  const login = contact.github.split("/").at(-1);
  return email === contact.email || email.toLowerCase().endsWith(`${login}@users.noreply.github.com`.toLowerCase());
}

/** Uma pessoa só assina este projeto, sem coautoria. O GitHub grava o commit quando a mudança é feita pelo site dele. */
export function scanCommit({ author, committer, message }, secret = PRIVATE) {
  if (!isOwner(author) || !(isOwner(committer) || committer === "noreply@github.com")) return true;
  return /co-authored-by|signed-off-by/i.test(message) || secret.some(([, pattern]) => pattern.test(message));
}

function git(...args) {
  return execFileSync("git", ["-c", "core.quotepath=off", ...args], { encoding: "utf8", maxBuffer: 1 << 28 });
}

function walk(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name));
}

function main() {
  const failures = [];
  const files = [...new Set(git("ls-files", "-z", "--cached", "--others", "--exclude-standard").split("\0"))]
    .filter((path) => path && existsSync(path));

  for (const path of files) {
    if (FORBIDDEN_FILE.test(path)) failures.push(`${path}: arquivo que não pode ser versionado`);
    const bytes = readFileSync(path);
    if (/\.(webp|png|jpe?g)$/i.test(path)) {
      if (/\.jpe?g$/i.test(path)) failures.push(`${path}: use .webp ou .png, que a trava sabe conferir`);
      const extra = imageMetadata(bytes);
      if (extra.length) failures.push(`${path}: imagem com metadados (${extra.join(", ")})`);
    } else if (!bytes.includes(0)) failures.push(...scanText(path, bytes.toString("utf8")));
  }

  let commits = 0;
  try {
    for (const entry of git("log", "--all", "--format=%h%x1f%ae%x1f%ce%x1f%B%x1e").split("\x1e")) {
      const [hash, author, committer, message = ""] = entry.trim().split("\x1f");
      if (!hash) continue;
      commits += 1;
      if (scanCommit({ author, committer, message })) failures.push(`commit ${hash}: autoria que não é a do dono do projeto`);
    }
  } catch {
    // Repositório ainda sem commits.
  }

  let served = 0;
  if (process.argv.includes("--build")) {
    // De `.next/server` só saem para o navegador a página e os dados dela. Os .js de lá ficam no servidor.
    const built = [
      ...walk(".next/server/app").filter((path) => /\.(html|rsc|body|txt)$/.test(path)),
      ...walk(".next/static").filter((path) => /\.(js|css|txt|json)$/.test(path)),
    ];
    if (!built.length) failures.push(".next: rode `npm run build` antes de `--build`");
    for (const path of built) {
      served += 1;
      failures.push(...scanServed(relative(".", path).split(sep).join("/"), readFileSync(path, "utf8")));
    }
  }

  if (failures.length) {
    console.error(`Higiene: ${failures.length} problema(s)\n${failures.map((line) => `  ${line}`).join("\n")}`);
    process.exit(1);
  }
  const scope = [`${files.length} arquivos`, `${commits} commits`, ...(served ? [`${served} arquivos do build`] : [])].join(", ");
  console.log(`Higiene ok: ${scope}${PRIVATE.length ? "" : " (sem a lista privada)"}.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
