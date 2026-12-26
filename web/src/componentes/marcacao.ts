/** Lê o Markdown reduzido do banco: parágrafos, listas, negrito, itálico, u/sup/sub, fórmula e marcadores. */

export type Trecho =
  | { tipo: "texto"; valor: string }
  | { tipo: "formula"; valor: string }
  | { tipo: "strong" | "em" | "u" | "sup" | "sub"; filhos: Trecho[] };
export type Bloco =
  | { tipo: "paragrafo"; filhos: Trecho[] }
  | { tipo: "lista"; itens: Trecho[][] }
  | { tipo: "tabela" | "figura"; numero: number };

const C = String.raw`(?:\\[\s\S]|[^\\])`; // um caractere, contando o escape como um só
const PEDACO = new RegExp(
  String.raw`\\\((.+?)\\\)|\\([!-/:-@\[-` + "`" + String.raw`{-~])|\*\*(${C}+?)\*\*(?!\*)|\*(?!\*)(${C}+?)\*(?!\*)|<(u|sup|sub)>([\s\S]*?)</\5>`, "g");

export function trechos(md: string): Trecho[] {
  const saida: Trecho[] = [];
  const texto = (t: string) => {
    const ultimo = saida.at(-1);
    if (!t) return;
    if (ultimo?.tipo === "texto") ultimo.valor += t; else saida.push({ tipo: "texto", valor: t });
  };
  let fim = 0;
  for (const m of md.matchAll(PEDACO)) {
    texto(md.slice(fim, m.index));
    fim = m.index + m[0].length;
    if (m[1]) saida.push({ tipo: "formula", valor: m[1] });
    else if (m[2]) texto(m[2]);
    else if (m[3]) saida.push({ tipo: "strong", filhos: trechos(m[3]) });
    else if (m[4]) saida.push({ tipo: "em", filhos: trechos(m[4]) });
    else saida.push({ tipo: m[5] as "u", filhos: trechos(m[6]) });
  }
  texto(md.slice(fim));
  return saida;
}

export function blocos(md: string): Bloco[] {
  return md.split(/\n{2,}/).filter((b) => b.trim()).map((b): Bloco => {
    const m = b.match(/^\{\{(tabela|figura):(\d+)\}\}$/);
    if (m) return { tipo: m[1] as "tabela", numero: Number(m[2]) };
    if (b.startsWith("- ")) return { tipo: "lista", itens: b.slice(2).split(/\n- /).map(trechos) };
    return { tipo: "paragrafo", filhos: trechos(b) };
  });
}

export const textoPuro = (ts: Trecho[]): string =>
  ts.map((t) => ("filhos" in t ? textoPuro(t.filhos) : t.valor)).join("");
