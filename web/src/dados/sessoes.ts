/**
 * Provas em andamento e feitas, guardadas neste aparelho. A gravação é síncrona e acontece a cada resposta:
 * fechar a aba ou perder a internet não perde nada.
 */
import { useSyncExternalStore } from "react";
import { ordemDasAlternativas } from "../nucleo/alternativas.ts";
import { corrigir, type Resposta, type Resultado } from "../nucleo/correcao.ts";
import { iniciar, retomar, type Cronometro } from "../nucleo/cronometro.ts";
import type { Aviso, Pedido } from "../nucleo/sorteio.ts";
import type { Letra } from "../nucleo/tipos.ts";
import type { Evento } from "../nucleo/erros.ts";
import type { Questao } from "./conteudo.ts";
import { gravar } from "./guardado.ts";

export type Modo = "oficial" | "cfc" | "rapido" | "personalizado" | "erros" | "trilha" | "adaptativo" | "nivelamento";
export interface RespostaSalva extends Resposta { em?: number }
export interface Sessao {
  id: string; modo: Modo; titulo: string; edicao?: string;
  /** Sem pausa e sem correção antes do fim. */
  real: boolean;
  pedido?: Pedido; avisos: Aviso[]; ids: string[];
  respostas: Record<string, RespostaSalva>;
  riscadas: Record<string, Letra[]>;
  marcadas: string[]; conferidas: string[];
  /** Acerto de cada questão já conferida no treino, para contar antes do fim. */
  acertos?: Record<string, boolean>;
  atual: number; rascunho: string;
  cronometro: Cronometro; finalizadaEm: number | null; resultado: Resultado | null;
}

const PREFIXO = "sessao:";
const cache = new Map<string, Sessao | null>();
const ouvintes = new Set<() => void>();
let lista: Sessao[] | null = null;

const avisar = () => { lista = null; ouvintes.forEach((f) => f()); };
const assinar = (f: () => void) => { ouvintes.add(f); return () => void ouvintes.delete(f); };
if (typeof window !== "undefined")
  window.addEventListener("storage", (e) => { if (!e.key || e.key.startsWith(PREFIXO)) { cache.clear(); avisar(); } });

export function lerSessao(id: string): Sessao | null {
  if (!cache.has(id)) {
    try { cache.set(id, JSON.parse(localStorage.getItem(PREFIXO + id) ?? "null")); } catch { cache.set(id, null); }
  }
  return cache.get(id)!;
}

function salvar(s: Sessao) {
  cache.set(s.id, s);
  gravar(PREFIXO + s.id, s);
  avisar();
}

/** Muda a sessão a partir do que está salvo agora, e não do que a tela mostrava. */
export function mudarSessao(id: string, muda: (s: Sessao) => Partial<Sessao>) {
  const s = lerSessao(id);
  if (s) salvar({ ...s, ...muda(s) });
}

export function listarSessoes(): Sessao[] {
  if (!lista) {
    const ids: string[] = [];
    try {
      for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.startsWith(PREFIXO)) ids.push(k.slice(PREFIXO.length)); }
    } catch { /* sem armazenamento: vale o que está na memória */ ids.push(...cache.keys()); }
    lista = ids.map(lerSessao).filter((s) => s !== null).sort((a, b) => b.cronometro.iniciadoEm - a.cronometro.iniciadoEm);
  }
  return lista;
}

export const useSessao = (id: string) => useSyncExternalStore(assinar, () => lerSessao(id));
export const useSessoes = () => useSyncExternalStore(assinar, listarSessoes);

export function criarSessao(n: Pick<Sessao, "modo" | "titulo" | "real" | "ids"> & Partial<Pick<Sessao, "edicao" | "pedido" | "avisos">> & { minutos: number }): string {
  const { minutos, ...resto } = n;
  // As listas de questões do pedido chegam a 20 mil caracteres e só servem ao sorteio: salvas, encheriam o navegador.
  if (resto.pedido) resto.pedido = { ...resto.pedido, evitar: undefined, somente: undefined };
  const id = crypto.randomUUID?.() ?? novaSemente() + novaSemente();
  salvar({
    avisos: [], ...resto, id, respostas: {}, riscadas: {}, marcadas: [], conferidas: [], atual: 0, rascunho: "",
    cronometro: iniciar(minutos, Date.now(), !n.real), finalizadaEm: null, resultado: null,
  });
  return id;
}

export const novaSemente = () => [...crypto.getRandomValues(new Uint8Array(6))].map((b) => b.toString(36).padStart(2, "0")).join("");
/** Mesmo ritmo da prova real: 4 horas para 50 questões. */
export const minutosPara = (n: number) => Math.ceil(n * 4.8);

/** Letra original em cada posição da tela. A prova oficial mantém a ordem da banca. */
export const ordemDe = (s: Sessao, q: Questao): Letra[] =>
  s.modo === "oficial" ? ["A", "B", "C", "D"] : ordemDasAlternativas(s.pedido?.semente ?? s.id, q.id, q.alternativas, q.enunciado_md);

export function finalizar(id: string, questoes: Map<string, Questao>) {
  mudarSessao(id, (s) => s.finalizadaEm ? {} : {
    cronometro: retomar(s.cronometro, Date.now()), finalizadaEm: Date.now(), atual: 0,
    resultado: corrigir(s.ids.map((i) => questoes.get(i)!), s.respostas),
  });
}

/** Situação mais recente de cada questão já corrigida, para os filtros do simulado. Em branco volta em "Que errei", mas não conta como vista. */
export function historico(sessoes: readonly Sessao[], soltas: readonly Evento[] = []) {
  const vistas = new Set([...sessoes.flatMap((s) => s.ids.filter((id) => s.respostas[id]?.letra)), ...soltas.map((e) => e.id)]);
  const brancas = sessoes.flatMap((s) => s.ids.filter((id) => s.resultado?.situacao[id] === "em_branco").map((id): Evento => ({ id, em: s.finalizadaEm ?? 0, certa: false })));
  const erradas = new Set<string>(), chutadas = new Set<string>();
  for (const e of [...eventosDe(sessoes), ...brancas, ...soltas].sort((a, b) => a.em - b.em)) {
    if (e.certa) erradas.delete(e.id); else erradas.add(e.id);
    if (e.chute) chutadas.add(e.id); else chutadas.delete(e.id);
  }
  return { vistas, erradas, chutadas };
}

export const ultimosSimulados = (sessoes: readonly Sessao[]) =>
  [...new Set(sessoes.filter((s) => !["oficial", "erros", "trilha"].includes(s.modo)).slice(0, 3).flatMap((s) => s.ids))];

/** Tudo o que já foi corrigido. Em branco e anulada não contam: não dizem o que a pessoa sabe. */
export function eventosDe(sessoes: readonly Sessao[]): Evento[] {
  return sessoes.flatMap((s) => s.ids.flatMap((id): Evento[] => {
    const r = s.respostas[id], sit = s.resultado?.situacao[id];
    const certa = sit ? sit === "certa" : s.acertos?.[id];
    if (!r?.letra || sit === "anulada" || certa === undefined) return [];
    return [{ id, em: r.em ?? s.finalizadaEm ?? s.cronometro.iniciadoEm, certa, chute: r.confianca === "chute", segundos: r.segundos }];
  }));
}
