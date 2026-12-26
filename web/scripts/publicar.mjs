/** Junta as imagens de "Ver original" ao site antes de enviar. Se VITE_RECORTES_URL apontar para outro lugar, não precisa. */
import { cpSync, existsSync, readdirSync } from "node:fs";
const de = new URL("../../dados/recortes/", import.meta.url), para = new URL("../dist/recortes/", import.meta.url);
if (!existsSync(de) || !readdirSync(de).length) throw new Error("dados/recortes está vazia: rode o pipeline antes de publicar.");
cpSync(de, para, { recursive: true });
