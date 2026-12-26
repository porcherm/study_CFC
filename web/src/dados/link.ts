/** Link de simulado: leva as questões, a semente das alternativas, o tempo e o modo de correção. */
import type { ResumoQuestao } from "../nucleo/tipos.ts";
import type { Sessao } from "./sessoes.ts";

export const fazerLink = (s: Sessao, origem: string) =>
  `${origem}/simulados/novo?${new URLSearchParams({ q: s.ids.join("_"), s: s.pedido?.semente ?? s.id, m: String(Math.round(s.cronometro.limite / 60_000)), ...(s.real ? { r: "1" } : {}) })}`;

export interface Recebido { ids: string[]; faltam: number; semente: string; minutos: number; real: boolean }
/** O link vem de fora: só passa o que existe no banco e está dentro dos limites. */
export function lerLink(u: URLSearchParams, questoes: readonly ResumoQuestao[]): Recebido | null {
  const pedidas = [...new Set((u.get("q") ?? "").split("_").filter(Boolean))].slice(0, 100);
  const existe = new Set(questoes.filter((q) => q.status === "valida").map((q) => q.id)), ids = pedidas.filter((id) => existe.has(id));
  const semente = u.get("s") ?? "", minutos = Number(u.get("m"));
  if (!ids.length || !/^[\w-]{1,64}$/.test(semente) || !Number.isInteger(minutos) || minutos < 1 || minutos > 600) return null;
  return { ids, faltam: pedidas.length - ids.length, semente, minutos, real: u.get("r") === "1" };
}
