/** Lê dados/estudo: aulas, cartões, glossário e normas. O formato está descrito em dados/estudo/LEIAME.md. */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";

const TIPOS = { C: "conceito", F: "formula", N: "norma", L: "lacuna", D: "lancamento" };
const lado = (t) => t.split(";").map((p) => { const m = /^(.+?)\s+([\d.]+,\d\d)$/.exec(p.trim()); if (!m) throw new Error(`lançamento sem valor: ${p}`); return [m[1], m[2]]; });

export function lerAulas(pasta) {
  const aulas = {}, cartoes = [], contas = [];
  for (const arquivo of readdirSync(pasta).filter((f) => f.endsWith(".md")).sort()) {
    const disciplina = arquivo.slice(0, -3);
    for (const parte of readFileSync(new URL(arquivo, pasta), "utf8").replace(/\r/g, "").split(/^# /m).slice(1)) {
      const [tema, ...linhas] = parte.split("\n");
      const aula = { disciplina, texto_md: "", exemplo_md: "", fontes: [] }, texto = [], exemplo = [];
      for (const l of linhas) {
        const c = /^([CFNLD]) (.+)$/.exec(l), marca = l.slice(0, 2);
        if (c) {
          const [frente, verso, credito] = c[2].split(/ \| /).map((x) => x.trim());
          const tipo = TIPOS[c[1]], id = createHash("sha1").update(`${tema}|${frente}`).digest("hex").slice(0, 10);
          const base = { id, tipo, baralho: disciplina, tema, frente, verso: "" };
          cartoes.push(tipo === "lancamento" ? { ...base, debito: lado(verso), credito: lado(credito) } : { ...base, verso: verso ?? "" });
        } else if (l.startsWith("fontes: ")) aula.fontes = l.slice(8).split(", ");
        else if (marca === "> ") exemplo.push(l.slice(2));
        else if (marca === "= ") { const [expressao, valor] = l.slice(2).split(" = "); contas.push({ tema, expressao, valor: Number(valor) }); }
        else texto.push(l);
      }
      // Cada bloco é separado por linha em branco; a lista forma um bloco só.
      aula.texto_md = texto.join("\n").trim();
      aula.exemplo_md = exemplo.join("\n\n");
      if (aulas[tema]) throw new Error(`aula repetida: ${tema}`);
      aulas[tema] = aula;
    }
  }
  return { aulas, cartoes, contas };
}

export const lerGlossario = (arquivo) => readFileSync(arquivo, "utf8").trim().split(/\r?\n/)
  .map((l) => { const i = l.indexOf(": "); return { termo: l.slice(0, i), texto: l.slice(i + 2) }; });

const LETRAS = ["A", "B", "C", "D"];
/** Um comentário: o id na primeira linha e um campo por linha. */
export function lerBloco(parte) {
  const [id, ...linhas] = parte.trim().split("\n"), campos = {};
  for (const l of linhas.filter(Boolean)) {
    const m = /^(Resposta|Certa|[A-D]|Conta|Norma|Revisado): (\S.*)$/.exec(l);
    if (!m || m[1] in campos) throw new Error(`comentário ${id}, linha inválida ou repetida: ${l}`);
    campos[m[1]] = m[2].replaceAll("R$ ", "R$\u00a0");
  }
  const { Resposta: resposta, Certa: certa, Conta: conta, Norma: norma, Revisado: revisado, ...erradas } = campos;
  if (!LETRAS.includes(resposta) || !certa || Object.keys(erradas).sort().join() !== LETRAS.filter((l) => l !== resposta).join())
    throw new Error(`comentário ${id}: faltam a resposta, o porquê da certa ou o de alguma errada`);
  return { id, comentario: { resposta, certa, erradas, conta, norma, revisado } };
}
export function lerComentarios(pasta) {
  const lidos = {};
  for (const arquivo of readdirSync(pasta).filter((f) => f.endsWith(".md")).sort())
    for (const parte of readFileSync(new URL(arquivo, pasta), "utf8").replace(/\r/g, "").split(/^## /m).slice(1)) {
      const { id, comentario } = lerBloco(parte);
      if (id in lidos) throw new Error(`comentário repetido: ${id}`);
      lidos[id] = comentario;
    }
  return lidos;
}

/** Só publica o comentário que chegou à mesma resposta do gabarito oficial. */
export function comentar(q, comentarios) {
  const c = comentarios[q.id];
  if (!c || q.anulada) return {};
  const { resposta, ...comentario } = c;
  return resposta === q.gabarito ? { comentario } : { revisar_comentario: true };
}
