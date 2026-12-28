import { comSemente, embaralhar, type Aleatorio } from "./semente.ts";
import type { Disciplina, ResumoQuestao } from "./tipos.ts";

export const CONFIANCA_MINIMA = 0.8;

export interface Pedido {
  semente: string;
  quantidade: number;
  /** Vazio ou ausente: sem filtro. */
  disciplinas?: string[];
  temas?: string[];
  bancas?: string[];
  anos?: number[];
  dificuldades?: number[];
  /** Restringe a estes ids: erradas, favoritas, chutadas ou nunca respondidas. */
  somente?: string[];
  /** Questões dos últimos 3 simulados. Faz parte do pedido salvo, para o link compartilhado dar a mesma prova. */
  evitar?: string[];
}

export type Aviso =
  | { tipo: "completada"; falta: string; quantidade: number; com: string }
  | { tipo: "repetida"; quantidade: number }
  | { tipo: "insuficiente"; pedidas: number; disponiveis: number };

export interface Sorteio {
  ids: string[];
  avisos: Aviso[];
}

/** Só entra no sorteio questão válida, não anulada, vigente e com tema seguro. */
export function sorteavel(q: ResumoQuestao): boolean {
  return q.status === "valida" && !q.anulada && q.vigencia === "vigente" && q.confianca_classificacao >= CONFIANCA_MINIMA;
}

export function disponiveis(questoes: readonly ResumoQuestao[], p: Omit<Pedido, "semente" | "quantidade">): ResumoQuestao[] {
  const aceita = <T>(lista: readonly T[] | undefined, valor: T) => !lista?.length || lista.includes(valor);
  const somente = p.somente && new Set(p.somente);
  return questoes.filter((q) =>
    sorteavel(q) && aceita(p.disciplinas, q.disciplina) && aceita(p.temas, q.tema) && aceita(p.bancas, q.banca) &&
    aceita(p.anos, q.ano) && aceita(p.dificuldades, q.dificuldade) && (!somente || somente.has(q.id)));
}

/**
 * Quantas questões cabem a cada disciplina. Com 50 questões dá exatamente os pesos. Com menos, a parte
 * inteira é fixa e as sobras são sorteadas na proporção do peso, para nenhuma disciplina ficar sempre de fora.
 */
export function cotas(disciplinas: readonly Disciplina[], quantidade: number, sorteio: Aleatorio): Map<string, number> {
  const total = disciplinas.reduce((s, d) => s + d.peso_simulado, 0);
  const saida = new Map<string, number>();
  let acumulado = 0;
  const inicio = sorteio();
  for (const d of disciplinas) {
    const exata = total ? (d.peso_simulado * quantidade) / total : 0;
    const inteira = Math.floor(exata + 1e-9);
    const fracao = Math.max(0, exata - inteira);
    // Amostragem sistemática: um ponto a cada unidade da soma das frações.
    const antes = Math.floor(acumulado - inicio + 1 + 1e-9);
    acumulado += fracao;
    saida.set(d.slug, inteira + Math.floor(acumulado - inicio + 1 + 1e-9) - antes);
  }
  return saida;
}

export function sortear(questoes: readonly ResumoQuestao[], disciplinas: readonly Disciplina[], pedido: Pedido): Sorteio {
  const sorteio = comSemente(pedido.semente);
  const evitar = new Set(pedido.evitar);
  const candidatas = disponiveis(questoes, pedido).sort((a, b) => (a.id < b.id ? -1 : 1));
  const avisos: Aviso[] = [];
  if (candidatas.length < pedido.quantidade)
    avisos.push({ tipo: "insuficiente", pedidas: pedido.quantidade, disponiveis: candidatas.length });
  const quantidade = Math.min(pedido.quantidade, candidatas.length);

  const filas = new Map<string, ResumoQuestao[]>();
  for (const q of embaralhar(candidatas, sorteio)) filas.set(q.disciplina, [...(filas.get(q.disciplina) ?? []), q]);
  // As vistas há pouco vão para o fim da fila: só saem quando as outras acabam.
  for (const [d, fila] of filas) filas.set(d, [...fila.filter((q) => !evitar.has(q.id)), ...fila.filter((q) => evitar.has(q.id))]);

  // Disciplina que o filtro excluiu não é falta: os pesos valem só entre as que podem aparecer.
  const filtrou = !!(pedido.disciplinas?.length || pedido.temas?.length || pedido.somente);
  const emJogo = disciplinas.filter((d) => !filtrou || filas.has(d.slug));
  const cota = cotas(emJogo, quantidade, sorteio);

  const sobra = (d: Disciplina) => (filas.get(d.slug)?.length ?? 0) - cota.get(d.slug)!;
  for (const d of emJogo) {
    while (sobra(d) < 0) {
      const doadora = emJogo.filter((x) => sobra(x) > 0)
        .sort((a, b) => Math.abs(a.peso_simulado - d.peso_simulado) - Math.abs(b.peso_simulado - d.peso_simulado))[0];
      const n = Math.min(-sobra(d), sobra(doadora));
      cota.set(d.slug, cota.get(d.slug)! - n);
      cota.set(doadora.slug, cota.get(doadora.slug)! + n);
      avisos.push({ tipo: "completada", falta: d.slug, quantidade: n, com: doadora.slug });
    }
  }

  const escolhidas = emJogo.flatMap((d) => (filas.get(d.slug) ?? []).slice(0, cota.get(d.slug)));
  const repetidas = escolhidas.filter((q) => evitar.has(q.id)).length;
  if (repetidas) avisos.push({ tipo: "repetida", quantidade: repetidas });
  return { ids: escolhidas.map((q) => q.id), avisos };
}

/**
 * Outras questões dos mesmos temas das erradas, uma por erro a cada volta, para nenhum tema tomar o treino todo.
 * Vêm antes as que a pessoa ainda não viu, depois as de dificuldade mais próxima e as mais novas.
 */
export function parecidas(questoes: readonly ResumoQuestao[], erradas: readonly string[], vistas: ReadonlySet<string>, limite: number): string[] {
  const fora = new Set(erradas), ids = new Set<string>();
  const filas = questoes.filter((q) => fora.has(q.id)).sort((a, b) => erradas.indexOf(a.id) - erradas.indexOf(b.id)).map((e) => {
    const longe = (q: ResumoQuestao) => Math.abs(q.dificuldade - e.dificuldade);
    return questoes.filter((q) => q.tema === e.tema && !fora.has(q.id) && sorteavel(q))
      .sort((a, b) => +vistas.has(a.id) - +vistas.has(b.id) || longe(a) - longe(b) || b.ano - a.ano || (a.id < b.id ? -1 : 1));
  });
  while (ids.size < limite && filas.some((f) => f.length))
    for (const fila of filas) {
      let q = fila.shift();
      while (q && ids.has(q.id)) q = fila.shift();
      if (q && ids.size < limite) ids.add(q.id);
    }
  return [...ids];
}

/**
 * Simulado adaptativo: cada questão sai de um tema sorteado na proporção da prioridade (peso na prova × o que falta
 * dominar). O tema perde força a cada questão que cede, para o simulado não ficar de um assunto só.
 */
export function sortearAdaptativo(questoes: readonly ResumoQuestao[], prioridade: Readonly<Record<string, number>>, pedido: Pedido): Sorteio {
  const sorteio = comSemente(pedido.semente), evitar = new Set(pedido.evitar);
  const candidatas = embaralhar(disponiveis(questoes, pedido).sort((a, b) => (a.id < b.id ? -1 : 1)), sorteio);
  const filas = new Map<string, ResumoQuestao[]>();
  for (const q of [...candidatas.filter((q) => !evitar.has(q.id)), ...candidatas.filter((q) => evitar.has(q.id))])
    filas.set(q.tema, [...(filas.get(q.tema) ?? []), q]);
  const temas = [...filas.keys()].sort(), cedidas = new Map<string, number>(), ids: string[] = [];
  while (ids.length < pedido.quantidade) {
    // Questão vista há pouco só sai quando nenhum tema tem outra.
    let vivos = temas.filter((t) => filas.get(t)!.length && !evitar.has(filas.get(t)![0].id));
    if (!vivos.length) vivos = temas.filter((t) => filas.get(t)!.length);
    if (!vivos.length) break;
    const pesos = vivos.map((t) => Math.max(prioridade[t] ?? 0, 1e-6) / (1 + (cedidas.get(t) ?? 0)) ** 2);
    let x = sorteio() * pesos.reduce((a, b) => a + b, 0), i = 0;
    while (i < vivos.length - 1 && (x -= pesos[i]) >= 0) i++;
    ids.push(filas.get(vivos[i])!.shift()!.id);
    cedidas.set(vivos[i], (cedidas.get(vivos[i]) ?? 0) + 1);
  }
  const avisos: Aviso[] = ids.length < pedido.quantidade ? [{ tipo: "insuficiente", pedidas: pedido.quantidade, disponiveis: ids.length }] : [];
  const repetidas = ids.filter((id) => evitar.has(id)).length;
  if (repetidas) avisos.push({ tipo: "repetida", quantidade: repetidas });
  return { ids, avisos };
}
