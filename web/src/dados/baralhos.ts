/** Cartões próprios: leitura dos campos, importação e exportação. */
import { esconder, revelar, temLacuna, type Cartao, type Lado } from "../nucleo/cartoes.ts";
import type { LinhaCsv } from "../nucleo/csv.ts";
import type { Disciplina } from "../nucleo/tipos.ts";
import { proprios } from "./estudo.ts";

export const novoId = () => `m-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

/** "Caixa 1.000,00" em cada linha: conta e valor no fim. Devolve null se alguma linha não tiver os dois. */
export function lerLado(texto: string): Lado | null {
  const linhas = texto.split("\n").map((l) => l.trim()).filter(Boolean);
  const pares = linhas.map((l) => /^(.*?\S)\s+(?:R\$\s*)?(\d[\d.]*(?:,\d{1,2})?)$/.exec(l));
  return pares.length && pares.every(Boolean) ? pares.map((m) => [m![1], m![2]]) : null;
}
const lado = (letra: string, l: Lado = []) => l.map(([c, v]) => `${letra}: ${c} ${v}`);

/** O cartão como duas faces de texto, que é o que o Anki entende. */
export function facesDe(c: Cartao): { frente: string; verso: string } {
  const lancamento = [...lado("D", c.debito), ...lado("C", c.credito)].join("\n");
  return {
    frente: esconder(c.frente),
    verso: [temLacuna(c.frente) ? revelar(c.frente) : "", lancamento, revelar(c.verso)].filter(Boolean).join("\n\n"),
  };
}

export const nomeDoBaralho = (b: string, disciplinas: readonly Disciplina[]) => disciplinas.find((d) => d.slug === b)?.nome ?? b;
export const paraLinhas = (cs: readonly Cartao[], ds: readonly Disciplina[]): LinhaCsv[] =>
  cs.filter((c) => c.tipo !== "questao").map((c) => ({ ...facesDe(c), baralho: nomeDoBaralho(c.baralho, ds) }));

/** Acrescenta os cartões do arquivo e pula os que já existem no mesmo baralho. */
export function importar(linhas: readonly LinhaCsv[], existentes: readonly Cartao[], ds: readonly Disciplina[]) {
  const chave = (l: LinhaCsv) => `${l.baralho}\n${l.frente.trim()}`, tem = new Set(paraLinhas(existentes, ds).map(chave));
  const novos: Cartao[] = [];
  for (const l of linhas) {
    if (tem.has(chave(l))) continue;
    tem.add(chave(l));
    novos.push({ id: novoId(), tipo: temLacuna(l.frente) ? "lacuna" : "conceito", baralho: ds.find((d) => d.nome === l.baralho)?.slug ?? l.baralho, frente: l.frente, verso: l.verso });
  }
  if (novos.length) proprios.mudar(({ lista }) => ({ lista: [...lista, ...novos] }));
  return { novos: novos.length, repetidos: linhas.length - novos.length };
}
export function baixar(nome: string, texto: string, tipo: string) {
  const url = URL.createObjectURL(new Blob([texto], { type: tipo })), a = document.createElement("a");
  a.href = url; a.download = nome; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
