import { cpSync, mkdirSync, rmSync } from "node:fs";
import { createServer } from "vite";
const copia = `${import.meta.dirname}/../node_modules/.cache/dados-admin`, origem = `${import.meta.dirname}/../../dados`;
rmSync(copia, { recursive: true, force: true });
mkdirSync(copia, { recursive: true });
for (const c of ["questoes", "estudo", "arvore.json", "calendario.json", "fontes.json", "revisoes.json", "relatos.json"]) cpSync(`${origem}/${c}`, `${copia}/${c}`, { recursive: true });
process.env.ADMIN_DADOS = copia;
process.env.VITE_FIREBASE_CONFIG = "";
await (await createServer({ server: { port: 5199, strictPort: true } })).listen();
