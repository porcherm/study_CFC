import { readdirSync, readFileSync } from "node:fs";
import * as commonmark from "commonmark";
import { expect, test } from "vitest";
import { blocos, textoPuro, trechos, type Bloco, type Trecho } from "./marcacao.ts";

const pasta = new URL("../../../dados/questoes/", import.meta.url);
const questoes = readdirSync(pasta).flatMap((f) => JSON.parse(readFileSync(new URL(f, pasta), "utf8")).questoes);
const FORMULA = /\\\(.+?\\\)/g;

/** Marca negrito e itálico no próprio texto, para comparar também o estilo. */
const nosso = (ts: Trecho[]): string => ts.map((t) =>
  t.tipo === "strong" ? `⟦${nosso(t.filhos)}⟧` : t.tipo === "em" ? `⟨${nosso(t.filhos)}⟩`
    : "filhos" in t ? `<${t.tipo}>${nosso(t.filhos)}</${t.tipo}>` : t.tipo === "formula" ? "§" : t.valor).join("");
const doBloco = (b: Bloco) => b.tipo === "paragrafo" ? [nosso(b.filhos)] : b.tipo === "lista" ? b.itens.map(nosso) : [`{{${b.tipo}:${b.numero}}}`];

function referencia(md: string): string[] {
  const saida: string[] = [];
  const passos = new commonmark.Parser().parse(md.replace(FORMULA, "§")).walker();
  let e, atual = "";
  while ((e = passos.next())) {
    const { type, literal } = e.node;
    if (type === "paragraph") { if (e.entering) atual = ""; else saida.push(atual); }
    else if (type === "strong") atual += e.entering ? "⟦" : "⟧";
    else if (type === "emph") atual += e.entering ? "⟨" : "⟩";
    else if (type === "softbreak") atual += "\n";
    else if (literal) atual += literal;
    else if (!["document", "list", "item"].includes(type)) saida.push(`bloco inesperado: ${type}`);
  }
  return saida;
}

/** Negrito com itálico e itálico com negrito têm a mesma aparência. */
const iguala = (bs: string[]) => bs.join("¶").replaceAll("⟨⟦", "⟦⟨").replaceAll("⟧⟩", "⟩⟧");

test("lê todas as questões do banco como um leitor CommonMark de referência", () => {
  const diferentes: string[] = [];
  let campos = 0;
  for (const q of questoes) for (const md of [q.apoio_md, q.enunciado_md, ...Object.values(q.alternativas)] as string[]) {
    if (!md) continue;
    campos++;
    const a = blocos(md).flatMap(doBloco), b = referencia(md);
    // Alternativa que é só "1." viraria lista vazia no leitor de referência; o nosso mostra o texto.
    if (/^\d+\.$/.test(md)) { expect(a).toEqual([md]); continue; }
    if (iguala(a) !== iguala(b)) diferentes.push(q.id);
  }
  expect(campos).toBeGreaterThan(8500);
  expect(diferentes).toEqual([]);
});

test("estilos aninhados, escapes e fórmula", () => {
  expect(nosso(trechos(String.raw`**a *b*** e \*c\* \(x_1\) R\$ 5`))).toBe("⟦a ⟨b⟩⟧ e *c* § R$ 5");
  expect(textoPuro(trechos("m<sup>2</sup>"))).toBe("m2");
});
