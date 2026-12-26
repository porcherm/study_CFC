import type { Confianca, Letra } from "./tipos.ts";

export interface QuestaoCorrigivel {
  id: string;
  disciplina: string;
  gabarito: Letra | null;
  anulada: boolean;
}

export interface Resposta {
  letra: Letra | null;
  confianca?: Confianca;
  segundos?: number;
}

export type Situacao = "certa" | "errada" | "em_branco" | "anulada";

export interface Resultado {
  nota: number;
  total: number;
  minimo: number;
  aprovado: boolean;
  /** Positivo: acima do mínimo. Negativo: abaixo. */
  saldo: number;
  situacao: Record<string, Situacao>;
  porDisciplina: Record<string, { acertos: number; erros: number }>;
  acertosPorChute: number;
  chutes: number;
  segundos: number;
}

/** Questão anulada dá o ponto a todos, respondida ou não, e o total não muda. Em branco conta como erro. */
export function corrigir(questoes: readonly QuestaoCorrigivel[], respostas: Record<string, Resposta>, parteMinima = 0.5): Resultado {
  const r: Resultado = {
    nota: 0, total: questoes.length, minimo: Math.ceil(questoes.length * parteMinima), aprovado: false, saldo: 0,
    situacao: {}, porDisciplina: {}, acertosPorChute: 0, chutes: 0, segundos: 0,
  };
  for (const q of questoes) {
    const resposta = respostas[q.id];
    const letra = resposta?.letra ?? null;
    if (!q.anulada && q.gabarito === null) throw new Error(`Questão ${q.id} sem gabarito`);
    const situacao: Situacao = q.anulada ? "anulada" : letra === null ? "em_branco" : letra === q.gabarito ? "certa" : "errada";
    const ponto = situacao === "certa" || situacao === "anulada";
    const d = (r.porDisciplina[q.disciplina] ??= { acertos: 0, erros: 0 });
    r.situacao[q.id] = situacao;
    if (ponto) { r.nota++; d.acertos++; } else d.erros++;
    if (!q.anulada && letra !== null && resposta?.confianca === "chute") {
      r.chutes++;
      if (ponto) r.acertosPorChute++;
    }
    r.segundos += resposta?.segundos ?? 0;
  }
  r.saldo = r.nota - r.minimo;
  r.aprovado = r.total > 0 && r.saldo >= 0;
  return r;
}
