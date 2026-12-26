/** Prepara o conteúdo do site a partir de `dados/`: um índice leve para o sorteio e um arquivo por prova. */
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { comentar, lerAulas, lerComentarios, lerGlossario } from "./aulas.mjs";
import { aplicarRevisoes, disciplinasDosTemas } from "./revisoes.mjs";

const raiz = new URL("../../", import.meta.url);
const dados = new URL("dados/", raiz);
const saida = new URL("web/public/conteudo/", raiz);
const ler = (c) => JSON.parse(readFileSync(new URL(c, dados), "utf8"));
const gravar = (c, v) => writeFileSync(new URL(c, saida), JSON.stringify(v));

rmSync(saida, { recursive: true, force: true });
mkdirSync(new URL("provas/", saida), { recursive: true });

const arvore = ler("arvore.json"), revisoes = ler("revisoes.json"), dono = disciplinasDosTemas(arvore), ignoradas = [];
const provas = readdirSync(new URL("questoes/", dados)).filter((f) => f.endsWith(".json")).map((f) => ler(`questoes/${f}`))
  .map((p) => ({ ...p, questoes: p.questoes.map((q) => aplicarRevisoes(q, revisoes, dono, ignoradas)) }))
  .sort((a, b) => b.edicao.data_prova.localeCompare(a.edicao.data_prova));
const edicoes = [], questoes = [], comentarios = lerComentarios(new URL("estudo/comentarios/", dados)), emRevisao = [];
let comentadas = 0;
let semFigura = 0;
for (const p of provas) {
  const { id, ano, numero, banca, data_prova, reaplicacao, fonte_url } = p.edicao;
  const visiveis = p.questoes.filter((q) => q.status === "valida");
  edicoes.push({
    id, ano, numero, banca, data_prova, reaplicacao, fonte_url, pdf_url: p.prova.pdf_url, gabarito_status: p.prova.gabarito_status,
    total: visiveis.length, anuladas: visiveis.filter((q) => q.anulada).length,
    a_conferir: visiveis.filter((q) => q.vigencia !== "vigente").length, ordem_sorteada: visiveis.some((q) => q.ordem_sorteada),
  });
  gravar(`provas/${id}.json`, visiveis.map(({ status, motivos, origem_classificacao, ...q }) => {
    const extra = comentar(q, comentarios);
    if (extra.comentario) comentadas++; else if (extra.revisar_comentario) emRevisao.push(q.id);
    return { ...q, ...extra };
  }));
  for (const q of visiveis) {
    questoes.push({
      id: q.id, disciplina: q.disciplina, tema: q.tema, banca, ano, dificuldade: q.dificuldade, anulada: q.anulada,
      status: q.status, vigencia: q.vigencia, confianca_classificacao: q.confianca_classificacao,
    });
    for (const f of q.figuras) {
      const de = new URL(`recortes/${f.url}`, dados), para = new URL(`figuras/${f.url}`, saida);
      if (!existsSync(de)) { semFigura++; continue; }
      mkdirSync(dirname(fileURLToPath(para)), { recursive: true });
      copyFileSync(de, para);
    }
  }
}
const { aulas, cartoes } = lerAulas(new URL("estudo/aulas/", dados));
// Quanto cada tema caiu nas provas da banca atual: decide a ordem do plano e do simulado adaptativo.
const caiu = {};
for (const q of questoes) if (q.banca === "FGV") caiu[q.tema] = (caiu[q.tema] ?? 0) + 1;
const edital = {};
gravar("indice.json", {
  edicoes, questoes, calendario: ler("calendario.json"),
  disciplinas: arvore.disciplinas.map(({ slug, nome, peso_simulado }) => ({ slug, nome, peso_simulado })),
  temas: arvore.disciplinas.flatMap((d) => d.temas.flatMap((t) => (t.subtemas ?? [t]).map((f) => {
    edital[f.slug] = { referencia: t.referencia_edital, texto: t.edital };
    return { slug: f.slug, nome: f.nome, disciplina: d.slug, caiu: caiu[f.slug] ?? 0, aula: f.slug in aulas };
  }))),
});
gravar("cartoes.json", cartoes);
gravar("carteirinha.json", ler("estudo/carteirinha.json"));
gravar("estudo.json", { aulas, edital, glossario: lerGlossario(new URL("estudo/glossario.md", dados)), normas: ler("estudo/normas.json") });
console.log(`conteúdo: ${edicoes.length} provas, ${questoes.length} questões, ${Object.keys(aulas).length} aulas, ${cartoes.length} cartões, ${comentadas} comentários` + (semFigura ? `; ${semFigura} figuras faltando, rode "importar.py montar"` : ""));
if (emRevisao.length) console.log(`revisar_comentario (resposta diferente do gabarito, não publicados): ${emRevisao.join(", ")}`);
for (const r of ignoradas) console.log(`revisão sem efeito, porque a importação mudou o valor de partida: ${r.questao}, ${r.campo}`);
