import { chaveDia, somarDias } from "./dias.ts";

/** Uma questão respondida e corrigida. */
export interface Evento { id: string; em: number; certa: boolean; chute?: boolean; segundos?: number }

export type Motivo = "nao_sabia" | "interpretei_mal" | "errei_conta" | "chutei";
export const MOTIVOS: [Motivo, string][] = [
  ["nao_sabia", "Não sabia"], ["interpretei_mal", "Interpretei mal"], ["errei_conta", "Errei a conta"], ["chutei", "Chutei"],
];

export interface ErroAberto { id: string; erros: number; ultimoErro: number; acertosSeguidos: number; proxima: string }

export const PRAZOS = [1, 7, 21] as const;

/**
 * Caderno de erros, refeito a partir do histórico. A 1ª volta é em 1 dia, a 2ª em 7 e as demais em 21, até dois
 * acertos seguidos. Acerto antes da data não conta, para não valer a memória do mesmo dia; erro antes da data recomeça.
 */
export function cadernoDeErros(eventos: readonly Evento[]): Map<string, ErroAberto> {
  const abertos = new Map<string, ErroAberto & { volta: number }>();
  for (const e of [...eventos].sort((a, b) => a.em - b.em)) {
    const dia = chaveDia(e.em), a = abertos.get(e.id);
    if (!a) {
      if (!e.certa) abertos.set(e.id, { id: e.id, erros: 1, ultimoErro: e.em, acertosSeguidos: 0, volta: 0, proxima: somarDias(dia, PRAZOS[0]) });
      continue;
    }
    const naData = dia >= a.proxima;
    if (!e.certa) { a.erros++; a.ultimoErro = e.em; a.acertosSeguidos = 0; if (!naData) a.volta = -1; }
    else if (naData) a.acertosSeguidos++;
    else continue;
    if (a.acertosSeguidos === 2) { abertos.delete(e.id); continue; }
    a.volta++;
    a.proxima = somarDias(dia, PRAZOS[Math.min(a.volta, PRAZOS.length - 1)]);
  }
  return abertos;
}
