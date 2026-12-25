// Depois do `next build`: cada página estática ganha uma CSP com o hash dos próprios scripts inline.
// O cabeçalho de next.config.ts vale para o site inteiro e precisa aceitar os scripts que o Next embute.
// Com as duas políticas, o navegador aplica a interseção: script inline sem hash conhecido não roda.
//
// A pasta das páginas depende de quem faz o build. Na Vercel, o adaptador dela roda dentro do `next build` e já deixa a
// saída pronta em `.next/output`. Por isso a busca é por todo HTML, e o tamanho que o Next anotou da página é refeito.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, sep } from "node:path";

const FOLDERS = [".next/server", ".next/output"];
const MANIFEST = ".next/prerender-manifest.json";
const INLINE = /<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g;
const PREVIOUS = /<meta http-equiv="Content-Security-Policy"[^>]*>/g;
const CHARSET = /<meta charSet="utf-8"\s*\/?>/i;

/** Tamanho da página antes e depois da CSP. A mesma página pode ter mais de um nome no disco: ela é escrita uma vez só. */
const sealed = new Map();

function seal(path) {
  const { dev, ino } = statSync(path, { bigint: true });
  const file = `${dev}:${ino}`;
  if (!sealed.has(file)) {
    const html = readFileSync(path, "utf8").replace(PREVIOUS, "");
    if (!CHARSET.test(html)) throw new Error(`${path}: sem <meta charset>, não sei onde pôr a CSP`);
    const hashes = new Set(
      [...html.matchAll(INLINE)].map(([, code]) => `'sha256-${createHash("sha256").update(code).digest("base64")}'`),
    );
    const policy = `script-src 'self' ${[...hashes].join(" ")}`.trim();
    const result = html.replace(CHARSET, (tag) => `${tag}<meta http-equiv="Content-Security-Policy" content="${policy}">`);
    writeFileSync(path, result);
    sealed.set(file, { before: Buffer.byteLength(html), after: Buffer.byteLength(result) });
  }
  return sealed.get(file);
}

/** Refaz o tamanho anotado. Se ele não era o da página, o Next mudou de formato, e é melhor parar aqui. */
function resize(note, { before, after }, path) {
  if (note?.htmlSize === undefined) return;
  if (![before, after].includes(note.htmlSize)) throw new Error(`${path}: o Next anotou ${note.htmlSize} bytes, e a página tem ${before}`);
  note.htmlSize = after;
}

const manifest = JSON.parse(readFileSync(MANIFEST, "utf8"));

for (const folder of FOLDERS.filter(existsSync)) {
  for (const entry of readdirSync(folder, { withFileTypes: true, recursive: true })) {
    if (!entry.isFile() || !entry.name.endsWith(".html")) continue;
    const path = join(entry.parentPath, entry.name).split(sep).join("/");
    const size = seal(path);

    // `.next/server/app/en/lab.html`, ou o mesmo nome depois de `/$/`, é a página `/en/lab`.
    const name = path.match(/^\.next\/server\/(?:app|route-cache\/.+\/\$)\/(.+)\.html$/)?.[1];
    if (name) resize(manifest.routes[name === "index" ? "/" : `/${name}`], size, path);

    const settings = path.replace(/\.prerender-fallback\.html$/, ".prerender-config.json");
    if (settings !== path) {
      const config = JSON.parse(readFileSync(settings, "utf8"));
      resize(config.initialMetadata, size, path);
      writeFileSync(settings, JSON.stringify(config));
    }
  }
}

writeFileSync(MANIFEST, JSON.stringify(manifest));

// Nenhuma página pode ter ficado de fora: toda página anotada pelo Next tem de estar com o tamanho novo.
const sizes = new Set([...sealed.values()].map(({ after }) => after));
const missed = Object.entries(manifest.routes).filter(([, note]) => note.htmlSize !== undefined && !sizes.has(note.htmlSize));
if (!sealed.size || missed.length) throw new Error(`CSP por hash ficou de fora: ${missed.map(([route]) => route).join(", ") || "nenhuma página encontrada"}`);
console.log(`CSP por hash em ${sealed.size} páginas.`);
