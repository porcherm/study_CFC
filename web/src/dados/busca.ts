import type { Questao } from "./conteudo.ts";

/** Sem acento e sem diferença entre maiúscula e minúscula. */
export const normalizar = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
/** Aceita só textos que têm todas as palavras procuradas. */
export function procurar(busca: string) {
  const palavras = normalizar(busca).split(/\s+/).filter(Boolean);
  return (texto: string) => { const t = normalizar(texto); return palavras.every((p) => t.includes(p)); };
}
/** Texto corrido, sem marcação nem lugar de tabela e figura. */
export const semMarcas = (md: string) => md.replace(/\{\{(?:tabela|figura):\d+\}\}|\*+|<\/?\w+>|\\[()]/g, " ").replace(/\\([^\w\s])/g, "$1").replace(/\s+/g, " ").trim();
export const textoDaQuestao = (q: Questao) => semMarcas([q.apoio_md ?? "", q.enunciado_md, ...Object.values(q.alternativas)].join(" "));
