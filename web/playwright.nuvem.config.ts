/** Conta e sincronização, contra o simulador do Firebase: `npm run e2e:nuvem`. Precisa de Java. */
import base from "./playwright.config.ts";

export default {
  ...base, testDir: "e2e/nuvem", testIgnore: [], workers: 2, outputDir: "node_modules/.cache/e2e-nuvem",
  use: { ...base.use, baseURL: "http://localhost:5198" },
  webServer: {
    command: "npx vite --port 5198 --strictPort", url: "http://localhost:5198", reuseExistingServer: false,
    env: { VITE_NUVEM_LOCAL: "1", VITE_FIREBASE_CONFIG: JSON.stringify({ apiKey: "demo", projectId: "demo-estudo", appId: "demo", authDomain: "localhost" }) },
  },
};
