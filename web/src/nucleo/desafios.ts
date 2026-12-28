import { chaveDia, segundaDe } from "./dias.ts";
import type { Evento } from "./erros.ts";

/** Desafio de qualquer disciplina. */
export const TODAS = "todas";
export const chaveDoDesafio = (semana: string, disciplina: string) => `${semana}|${disciplina}`;

/** Questões diferentes já corrigidas na semana que começa nesta segunda. Refazer a mesma não soma. */
export const feitasNaSemana = (eventos: readonly Evento[], semana: string): Set<string> =>
  new Set(eventos.filter((e) => segundaDe(chaveDia(e.em)) === semana).map((e) => e.id));

export interface Desafio { chave: string; semana: string; disciplina: string; meta: number; feitas: number }
/** Os desafios com o que já foi feito, da semana mais nova para a mais antiga. */
export function andamento(metas: Readonly<Record<string, number>>, eventos: readonly Evento[], disciplinaDe: (id: string) => string | undefined): Desafio[] {
  const semanas = new Map<string, Set<string>>();
  return Object.entries(metas).map(([chave, meta]) => {
    const [semana, disciplina] = chave.split("|");
    if (!semanas.has(semana)) semanas.set(semana, feitasNaSemana(eventos, semana));
    const feitas = [...semanas.get(semana)!].filter((id) => disciplina === TODAS || disciplinaDe(id) === disciplina).length;
    return { chave, semana, disciplina, meta, feitas };
  }).sort((a, b) => b.semana.localeCompare(a.semana) || a.disciplina.localeCompare(b.disciplina));
}
