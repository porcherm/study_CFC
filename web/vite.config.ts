import { createReadStream, existsSync } from "node:fs";
import { join, normalize, resolve, sep } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import type { Connect, Plugin } from "vite";
import { defineConfig } from "vitest/config";

const RECORTES = resolve(import.meta.dirname, "../dados/recortes");

/** Neste computador, as imagens de "Ver original" saem direto de dados/recortes. Publicado, vêm de VITE_RECORTES_URL. */
function recortes(): Plugin {
  const servir: Connect.NextHandleFunction = (req, res, next) => {
    const arquivo = normalize(join(RECORTES, decodeURIComponent((req.url ?? "").split("?")[0])));
    if (!arquivo.startsWith(RECORTES + sep) || !arquivo.endsWith(".webp") || !existsSync(arquivo)) return next();
    res.setHeader("Content-Type", "image/webp");
    createReadStream(arquivo).pipe(res);
  };
  return {
    name: "recortes",
    configureServer: (s) => void s.middlewares.use("/recortes", servir),
    configurePreviewServer: (s) => void s.middlewares.use("/recortes", servir),
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), recortes()],
  test: { include: ["src/**/*.test.{ts,tsx}"] },
});
