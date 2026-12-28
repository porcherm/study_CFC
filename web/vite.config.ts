import { createHash } from "node:crypto";
import { createReadStream, existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, normalize, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import type { Connect, Plugin } from "vite";
import { defineConfig } from "vitest/config";
import { loadEnv } from "vite";
// @ts-expect-error script sem tipos
import { protegerAdmin, servirAdmin } from "./scripts/admin.mjs";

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

/** Área de administração, só em `npm run dev`. ADMIN_DADOS aponta para uma cópia nos testes. */
const admin = (): Plugin => ({
  name: "admin", apply: "serve",
  configureServer(s) {
    const { ADMIN_SENHA } = loadEnv(s.config.mode, s.config.envDir, "ADMIN_");
    s.middlewares.use("/admin", protegerAdmin(ADMIN_SENHA));
    const dados = process.env.ADMIN_DADOS ? pathToFileURL(process.env.ADMIN_DADOS + "/") : new URL("../dados/", import.meta.url);
    s.middlewares.use("/admin/api", servirAdmin(dados));
  },
});

/** Escreve o sw.js com a lista de tudo o que foi publicado. As fontes .ttf e .woff do KaTeX só servem a navegador sem woff2. */
function semInternet(): Plugin {
  let pasta = "";
  return {
    name: "sem-internet", apply: "build",
    configResolved: (c) => { pasta = resolve(c.root, c.build.outDir); },
    closeBundle() {
      const arquivos = readdirSync(pasta, { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && !/\.(ttf|woff)$|^sw\.js$/.test(f.name)).map((f) => join(f.parentPath, f.name));
      const lista = Object.fromEntries(arquivos.map((a) => {
        const url = a.slice(pasta.length).replaceAll(sep, "/");
        return [url === "/index.html" ? "/" : url, createHash("sha1").update(readFileSync(a)).digest("hex").slice(0, 10)];
      }));
      writeFileSync(join(pasta, "sw.js"), readFileSync(resolve(import.meta.dirname, "scripts/sw.js"), "utf8").replace("__LISTA__", JSON.stringify(lista)));
    },
  };
}

/** O site montado aqui responde com os cabeçalhos de segurança do publicado, para os testes pegarem um bloqueio. */
const doSite: { source: string; headers: { key: string; value: string }[] } = JSON.parse(readFileSync(resolve(import.meta.dirname, "../firebase.json"), "utf8")).hosting.headers.find((h: { source: string }) => h.source === "**");

export default defineConfig({
  preview: { headers: Object.fromEntries(doSite.headers.map((h) => [h.key, h.value])) },
  plugins: [react(), tailwindcss(), recortes(), semInternet(), admin()],
  test: { include: ["src/**/*.test.{ts,tsx}"] },
});
