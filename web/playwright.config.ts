import { defineConfig } from "@playwright/test";

const tamanho = (width: number, height: number, celular: boolean) => ({ viewport: { width, height }, hasTouch: celular, isMobile: celular });

export default defineConfig({
  testDir: "e2e", testIgnore: "nuvem/**",
  workers: 3,
  fullyParallel: true,
  outputDir: "node_modules/.cache/e2e",
  use: { baseURL: "http://localhost:4173", channel: "msedge", locale: "pt-BR", serviceWorkers: "block" },
  projects: [
    { name: "celular", use: tamanho(360, 740, true) },
    { name: "computador", use: tamanho(1280, 800, false) },
  ],
  webServer: [{ command: "npx vite preview --port 4173 --strictPort", url: "http://localhost:4173", reuseExistingServer: true },
    // A administração grava em dados/: os testes usam uma cópia.
    { command: "node e2e/servidor-admin.mjs", url: "http://localhost:5199", reuseExistingServer: false }],
});
