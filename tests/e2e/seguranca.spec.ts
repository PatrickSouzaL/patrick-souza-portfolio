import { expect, test } from "@playwright/test";
import { allPages } from "./apoio.ts";

/** O endereço que não existe também é página, e a CSP dele não pode faltar. */
const missing = "/nao-existe";

for (const path of [...allPages, missing]) {
  test(`${path}: cabeçalhos e CSP`, async ({ request }) => {
    const response = await request.get(path);
    const headers = response.headers();
    const csp = headers["content-security-policy"] ?? "";
    for (const rule of ["object-src 'none'", "frame-ancestors 'none'", "base-uri 'self'", "form-action 'none'"]) expect(csp).toContain(rule);
    expect(csp).not.toContain("unsafe-eval");
    expect(headers["strict-transport-security"]).toContain("max-age=63072000");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["permissions-policy"]).toContain("camera=()");
    expect(headers["x-powered-by"]).toBeUndefined();
    // Estática na borda: nada de nonce nem cookie. Só a página inexistente não fica guardada.
    expect(headers["cache-control"]).toContain(path === missing ? "no-store" : "s-maxage");
    expect(headers["set-cookie"]).toBeUndefined();

    const meta = (await response.text()).match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1] ?? "";
    expect(meta).toContain("'sha256-");
    expect(meta).not.toContain("unsafe-inline");
  });
}

test("script inline injetado não roda, nem atributo de evento", async ({ page }) => {
  await page.goto("/");
  const ran = await page.evaluate(async () => {
    const target = window as unknown as { injected?: string };
    const script = document.createElement("script");
    script.textContent = "window.injected = 'script'";
    document.body.append(script);
    const image = document.createElement("img");
    image.setAttribute("onerror", "window.injected = 'onerror'");
    image.src = "/nao-existe.png";
    document.body.append(image);
    await new Promise((resolve) => setTimeout(resolve, 500));
    return target.injected ?? null;
  });
  expect(ran).toBeNull();
});

test("nada é buscado fora do próprio domínio", async ({ page, baseURL }) => {
  // São dez páginas, e cada uma só conta depois de a rede sossegar.
  test.slow();
  const outside: string[] = [];
  page.on("request", (item) => !item.url().startsWith(baseURL!) && !/^(data|blob):/.test(item.url()) && outside.push(item.url()));
  for (const path of allPages) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
  }
  expect(outside).toEqual([]);
});
