import { readFileSync } from "node:fs";
import katex from "katex";
import { expect, test } from "vitest";
// @ts-expect-error script sem tipos
import { lerAulas, lerGlossario } from "../../scripts/aulas.mjs";
import { blocos, textoPuro, trechos, type Trecho } from "../componentes/marcacao.ts";
import { esconder, revelar, temLacuna, type Cartao } from "../nucleo/cartoes.ts";

const dados = new URL("../../../dados/", import.meta.url);
const json = (c: string) => JSON.parse(readFileSync(new URL(c, dados), "utf8"));
const { aulas, cartoes, contas } = lerAulas(new URL("estudo/aulas/", dados)) as {
  aulas: Record<string, { disciplina: string; texto_md: string; exemplo_md: string; fontes: string[] }>;
  cartoes: Cartao[]; contas: { tema: string; expressao: string; valor: number }[];
};
const temas = new Map<string, string>(json("arvore.json").disciplinas.flatMap((d: any) =>
  d.temas.flatMap((t: any) => (t.subtemas ?? [t]).map((f: any) => [f.slug, d.slug]))));
const formulas = (ts: Trecho[]): string[] => ts.flatMap((t) => t.tipo === "formula" ? [t.valor] : "filhos" in t ? formulas(t.filhos) : []);

test("cada aula é de um tema do edital, na disciplina certa, com exemplo, cartões e fontes conhecidas", () => {
  const normas = new Set(json("estudo/normas.json").normas.map((n: any) => n.nome));
  for (const [tema, a] of Object.entries(aulas)) {
    expect(temas.get(tema), tema).toBe(a.disciplina);
    expect(a.texto_md.length, tema).toBeGreaterThan(150);
    expect(a.exemplo_md.length, tema).toBeGreaterThan(30);
    expect(a.fontes.filter((f) => !normas.has(f)), tema).toEqual([]);
    expect(cartoes.some((c) => c.tema === tema), tema).toBe(true);
  }
});

test("as contas dos exemplos fecham", () => {
  expect(contas.length).toBeGreaterThan(80);
  for (const { tema, expressao, valor } of contas) {
    expect(expressao).toMatch(/^[\d\s.,()+\-*/maxin]+$/);
    const r = new Function("max", "min", `return ${expressao}`)(Math.max, Math.min);
    expect(Math.abs(r - valor), `${tema}: ${expressao} deu ${r}`).toBeLessThan(0.005);
  }
});

test("cartões: sem repetição, completos e com lançamento fechado", () => {
  expect(new Set(cartoes.map((c) => c.id)).size).toBe(cartoes.length);
  const soma = (l: [string, string][]) => l.reduce((s, [, v]) => s + Number(v.replace(/[.,]/g, "")), 0);
  for (const c of cartoes) {
    if (c.tipo === "lancamento") expect(soma(c.debito!), c.frente).toBe(soma(c.credito!));
    else if (c.tipo === "lacuna") expect(temLacuna(c.frente), c.frente).toBe(true);
    else expect(c.verso, c.frente).toBeTruthy();
  }
});

test("todo o texto é lido sem sobra de marcação e as fórmulas são válidas", () => {
  const textos = [...Object.values(aulas).flatMap((a) => [a.texto_md, a.exemplo_md]), ...cartoes.flatMap((c) => [esconder(c.frente), revelar(c.frente), c.verso])];
  for (const t of textos.filter(Boolean)) for (const b of blocos(t)) {
    const partes: Trecho[][] = b.tipo === "paragrafo" ? [b.filhos] : b.tipo === "lista" ? b.itens : [];
    expect(partes.length, t).toBeGreaterThan(0);
    for (const p of partes) {
      expect(textoPuro(p.filter((x) => x.tipo !== "formula")), t).not.toMatch(/\*\*|\\\(|\{\{|^- | - \*/);
      for (const f of formulas(p)) katex.renderToString(f, { throwOnError: true });
    }
  }
  expect(trechos("ok")).toBeTruthy();
});

test("glossário em ordem alfabética, sem repetição", () => {
  const g = lerGlossario(new URL("estudo/glossario.md", dados)).map((x: any) => x.termo);
  expect(g).toEqual([...new Set(g)].sort((a: any, b: any) => a.localeCompare(b, "pt-BR")));
});
