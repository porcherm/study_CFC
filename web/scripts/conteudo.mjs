/** Prepara o conteúdo do site a partir de `dados/`: um índice leve para o sorteio e um arquivo por prova. */
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = new URL("../../", import.meta.url);
const dados = new URL("dados/", raiz);
const saida = new URL("web/public/conteudo/", raiz);
const ler = (c) => JSON.parse(readFileSync(new URL(c, dados), "utf8"));
const gravar = (c, v) => writeFileSync(new URL(c, saida), JSON.stringify(v));

rmSync(saida, { recursive: true, force: true });
mkdirSync(new URL("provas/", saida), { recursive: true });

const provas = readdirSync(new URL("questoes/", dados)).filter((f) => f.endsWith(".json")).map((f) => ler(`questoes/${f}`))
  .sort((a, b) => b.edicao.data_prova.localeCompare(a.edicao.data_prova));
const edicoes = [], questoes = [];
let semFigura = 0;
for (const p of provas) {
  const { id, ano, numero, banca, data_prova, reaplicacao, fonte_url } = p.edicao;
  const visiveis = p.questoes.filter((q) => q.status === "valida");
  edicoes.push({
    id, ano, numero, banca, data_prova, reaplicacao, fonte_url, pdf_url: p.prova.pdf_url, gabarito_status: p.prova.gabarito_status,
    total: visiveis.length, anuladas: visiveis.filter((q) => q.anulada).length,
    a_conferir: visiveis.filter((q) => q.vigencia !== "vigente").length, ordem_sorteada: visiveis.some((q) => q.ordem_sorteada),
  });
  gravar(`provas/${id}.json`, visiveis.map(({ status, motivos, origem_classificacao, ...q }) => q));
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
const arvore = ler("arvore.json");
gravar("indice.json", {
  edicoes, questoes, calendario: ler("calendario.json"),
  disciplinas: arvore.disciplinas.map(({ slug, nome, peso_simulado }) => ({ slug, nome, peso_simulado })),
  temas: arvore.disciplinas.flatMap((d) => d.temas.flatMap((t) => (t.subtemas ?? [t]).map((f) => ({ slug: f.slug, nome: f.nome, disciplina: d.slug })))),
});
console.log(`conteúdo: ${edicoes.length} provas, ${questoes.length} questões` + (semFigura ? `; ${semFigura} figuras faltando, rode "importar.py montar"` : ""));
