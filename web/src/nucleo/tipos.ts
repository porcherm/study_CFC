/** Tipos das regras de prova e simulado. Nada aqui depende de tela, rede ou banco. */

export type Letra = "A" | "B" | "C" | "D";
export const LETRAS: readonly Letra[] = ["A", "B", "C", "D"];

/** O que o sorteio precisa saber de cada questão, sem carregar o texto. */
export interface ResumoQuestao {
  id: string;
  disciplina: string;
  tema: string;
  banca: string;
  ano: number;
  dificuldade: 1 | 2 | 3;
  anulada: boolean;
  status: "valida" | "revisar";
  vigencia: "vigente" | "desatualizada" | "revisar";
  confianca_classificacao: number;
}

export interface Disciplina {
  slug: string;
  nome: string;
  peso_simulado: number;
}

export type Confianca = "certeza" | "duvida" | "chute";
