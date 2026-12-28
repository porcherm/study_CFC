import { defineConfig } from "@playwright/test";

const tamanho = (width: number, height: number, celular: boolean) => ({ viewport: { width, height }, hasTouch: celular, isMobile: celular });

// Credencial efêmera herdada somente pelo servidor e pelos processos de teste.
process.env.CFC_TEST_ADMIN ??= crypto.randomUUID();

const DIST = "node_modules/.cache/dist-e2e";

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
  webServer: [{
    // Montado sem contas: aqui se testa o estudo. A entrada obrigatória e a sincronização ficam em e2e/nuvem.
    command: `npm run conteudo && npx vite build --outDir ${DIST} --emptyOutDir && npx vite preview --outDir ${DIST} --port 4173 --strictPort`,
    url: "http://localhost:4173", reuseExistingServer: false, timeout: 120_000, env: { VITE_FIREBASE_CONFIG: "" },
  },
    // A administração grava em dados/: os testes usam uma cópia.
    { command: "node e2e/servidor-admin.mjs", env: { ADMIN_SENHA: process.env.CFC_TEST_ADMIN }, url: "http://localhost:5199", reuseExistingServer: false }],
});
