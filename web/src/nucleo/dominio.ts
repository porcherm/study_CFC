import { chaveDia, somarDias } from "./dias.ts";
import type { Evento } from "./erros.ts";
import type { Disciplina } from "./tipos.ts";

export interface Dominio { respondidas: number; certas: number }

/** Vale a resposta mais recente de cada questão: é o que a pessoa sabe hoje. */
export function dominioPor(eventos: readonly Evento[], grupo: (id: string) => string | undefined): Map<string, Dominio> {
  const ultima = new Map<string, Evento>();
  for (const e of eventos) if ((ultima.get(e.id)?.em ?? -1) <= e.em) ultima.set(e.id, e);
  const saida = new Map<string, Dominio>();
  for (const e of ultima.values()) {
    const g = grupo(e.id);
    if (g === undefined) continue;
    const d = saida.get(g) ?? { respondidas: 0, certas: 0 };
    d.respondidas++; if (e.certa) d.certas++;
    saida.set(g, d);
  }
  return saida;
}

/** Acerto puxado para a média da pessoa quando há poucas respostas: 1 acerto em 1 não é domínio. */
export const acertoEsperado = (d: Dominio | undefined, media: number, forca = 4) =>
  ((d?.certas ?? 0) + media * forca) / ((d?.respondidas ?? 0) + forca);

export const media = (ds: Iterable<Dominio>, padrao = 0.5) => {
  let r = 0, c = 0;
  for (const d of ds) { r += d.respondidas; c += d.certas; }
  return r ? c / r : padrao;
};

export const MINIMO_PROJECAO = 100;
export interface Projecao { de: number; ate: number; respondidas: number }

/**
 * Nota provável em 50 questões. Usa a primeira resposta de cada questão, porque refazer a mesma infla o acerto.
 * A faixa cobre cerca de 80% dos casos: soma o acaso da prova à incerteza de cada disciplina.
 */
export function projetar(eventos: readonly Evento[], disciplinas: readonly Disciplina[], disciplinaDe: (id: string) => string | undefined): Projecao | null {
  const primeira = new Map<string, Evento>();
  for (const e of eventos) if ((primeira.get(e.id)?.em ?? Infinity) > e.em) primeira.set(e.id, e);
  if (primeira.size < MINIMO_PROJECAO) return null;
  const por = dominioPor([...primeira.values()], disciplinaDe), geral = media(por.values());
  let nota = 0, variancia = 0;
  for (const { slug, peso_simulado: w } of disciplinas) {
    const p = acertoEsperado(por.get(slug), geral), n = (por.get(slug)?.respondidas ?? 0) + 4;
    nota += w * p;
    variancia += w * p * (1 - p) + (w * w * p * (1 - p)) / (n + 1);
  }
  const margem = 1.28 * Math.sqrt(variancia);
  return { de: Math.max(0, Math.floor(nota - margem)), ate: Math.min(50, Math.ceil(nota + margem)), respondidas: primeira.size };
}

/** Dias seguidos com estudo. Hoje ainda sem estudo não zera a conta. */
export function diasSeguidos(dias: ReadonlySet<string>, hoje: string): number {
  let n = 0, d = dias.has(hoje) ? hoje : somarDias(hoje, -1);
  while (dias.has(d)) { n++; d = somarDias(d, -1); }
  return n;
}
/** O convite para criar conta volta uma única vez, depois de três dias de estudo desde a primeira recusa. */
export const podeConvidar = (recusas: readonly string[], dias: ReadonlySet<string>) =>
  !recusas.length || (recusas.length === 1 && [...dias].filter((d) => d > recusas[0]).length >= 3);
export const porDia = (instantes: Iterable<number>) => {
  const m = new Map<string, number>();
  for (const t of instantes) { const d = chaveDia(t); m.set(d, (m.get(d) ?? 0) + 1); }
  return m;
};

export type EstadoTopico = "nao_visto" | "estudando" | "revisado" | "dominado";
export const ESTADOS: [EstadoTopico, string][] = [["nao_visto", "Não visto"], ["estudando", "Estudando"], ["revisado", "Revisado"], ["dominado", "Dominado"]];

/** Estado sugerido pelo que a pessoa já fez. A escolha manual vale mais. */
export function estadoSugerido(d: Dominio | undefined, aulaLida: boolean): EstadoTopico {
  const n = d?.respondidas ?? 0, p = n ? d!.certas / n : 0;
  if (n >= 8 && p >= 0.8) return "dominado";
  if (n >= 5 && p >= 0.6) return "revisado";
  return n || aulaLida ? "estudando" : "nao_visto";
}
