import { comoData, diasEntre, somarDias } from "./dias.ts";

export interface TemaDoPlano { slug: string; disciplina: string; peso: number; /** Acerto esperado, de 0 a 1. */ dominio: number }
export type Bloco =
  | { tipo: "tema"; tema: string; minutos: number }
  | { tipo: "revisao"; minutos: number }
  | { tipo: "simulado"; questoes: number; minutos: number };
export interface DiaDoPlano { dia: string; retaFinal: boolean; blocos: Bloco[] }
export interface PedidoDePlano {
  hoje: string; prova: string;
  /** Minutos livres por dia da semana, de domingo a sábado. */
  minutos: readonly number[];
  temas: readonly TemaDoPlano[];
  /** Minutos já estudados de cada tema. */
  feitos: Readonly<Record<string, number>>;
  /** Dias de reta final, definidos quando o plano nasce. Recalcular pelo que resta faria a reta encolher todo dia. */
  reta?: number;
}

const BLOCO = 30;
const MINUTOS_POR_QUESTAO = 4.8;

export const tamanhoDaReta = (dias: number) => Math.min(dias, Math.max(3, Math.min(21, Math.round(dias * 0.2))));

/**
 * Do dia de hoje até a véspera da prova. É sempre refeito a partir de hoje e do que já foi estudado: um dia
 * perdido só faz os blocos dele voltarem para a fila, sem acumular atraso.
 */
export function montarPlano({ hoje, prova, minutos, temas, feitos, reta: retaPedida }: PedidoDePlano): DiaDoPlano[] {
  const total = Math.max(0, diasEntre(hoje, prova)), reta = Math.min(total, retaPedida ?? tamanhoDaReta(total));
  const blocosDe = new Map(temas.map((t) => [t.slug, (feitos[t.slug] ?? 0) / BLOCO]));
  // Peso × dificuldade: tema dominado ainda recebe um pouco, para manutenção.
  const prioridade = new Map(temas.map((t) => [t.slug, t.peso * (1.2 - t.dominio)]));
  let anterior = "";
  const proximoTema = () => {
    const nota = (t: TemaDoPlano) => prioridade.get(t.slug)! / (blocosDe.get(t.slug)! + 1);
    let melhor: TemaDoPlano | undefined, outro: TemaDoPlano | undefined;
    for (const t of temas) {
      if (!melhor || nota(t) > nota(melhor)) melhor = t;
      if (t.disciplina !== anterior && (!outro || nota(t) > nota(outro))) outro = t;
    }
    // Alterna disciplinas quando isso não atropela o que é muito mais importante.
    const t = outro && melhor && nota(outro) >= nota(melhor) / 2 ? outro : melhor;
    if (t) { anterior = t.disciplina; blocosDe.set(t.slug, blocosDe.get(t.slug)! + 1); }
    return t;
  };
  const estudar = (min: number): Bloco[] => {
    const blocos: Bloco[] = [];
    while (min >= 15) {
      const m = min - BLOCO >= 15 ? BLOCO : min, t = proximoTema();
      if (!t) break;
      blocos.push({ tipo: "tema", tema: t.slug, minutos: m });
      min -= m;
    }
    return blocos;
  };

  // Alternado de trás para a frente: o dia tem o mesmo papel seja qual for o dia em que o plano é refeito.
  const livres = Array.from({ length: total }, (_, i) => minutos[comoData(somarDias(hoje, i)).getDay()] ?? 0);
  const faltam = (i: number) => livres.slice(i).filter((m) => m >= 15).length;

  return Array.from({ length: total }, (_, i) => {
    const dia = somarDias(hoje, i), livre = livres[i], retaFinal = i >= total - reta;
    if (livre < 15) return { dia, retaFinal, blocos: [] };
    if (retaFinal) {
      const questoes = livre >= 240 ? 50 : [20, 10, 5].find((n) => Math.ceil(n * MINUTOS_POR_QUESTAO) <= livre);
      if (questoes && faltam(i) % 2 === 0) {
        const m = Math.ceil(questoes * MINUTOS_POR_QUESTAO), resto = livre - m;
        return { dia, retaFinal, blocos: [{ tipo: "simulado", questoes, minutos: m }, ...(resto >= 15 ? [{ tipo: "revisao", minutos: resto } as Bloco] : [])] };
      }
      const revisao = livre < 45 ? livre : Math.ceil(livre / 2 / 5) * 5;
      return { dia, retaFinal, blocos: [{ tipo: "revisao", minutos: revisao }, ...estudar(livre - revisao)] };
    }
    const revisao = livre >= 45 ? Math.min(30, Math.round(livre / 4 / 5) * 5) : 0;
    return { dia, retaFinal, blocos: [...(revisao ? [{ tipo: "revisao", minutos: revisao } as Bloco] : []), ...estudar(livre - revisao)] };
  });
}
