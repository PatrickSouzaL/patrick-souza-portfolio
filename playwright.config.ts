import { defineConfig } from "@playwright/test";

const port = 3100;

/** Roda contra o build de produção. `npm run build` vem antes. */
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  // No CI a cena é desenhada pelo processador, sem placa de vídeo, e tudo demora mais.
  timeout: process.env.CI ? 180_000 : 30_000,
  expect: { timeout: process.env.CI ? 15_000 : 5_000 },
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${port}`, channel: "chrome", viewport: { width: 1366, height: 768 } },
  projects: [
    {
      name: "site",
      testIgnore: /sem-webgl/,
      // Sem placa de vídeo, como no CI, os testes da cena a aceitam desenhada pelo processador (`withScene`).
      use: { launchOptions: { args: ["--enable-gpu", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"] } },
    },
    { name: "sem-webgl", testMatch: /sem-webgl/, use: { launchOptions: { args: ["--disable-gpu", "--disable-3d-apis"] } } },
    // Máquina virtual ou acesso remoto: o WebGL existe, mas quem desenha é o processador.
    { name: "sem-placa", testMatch: /sem-webgl/, use: { launchOptions: { args: ["--disable-gpu", "--enable-unsafe-swiftshader"] } } },
  ],
  webServer: { command: `npx next start -p ${port}`, port, reuseExistingServer: false },
});
