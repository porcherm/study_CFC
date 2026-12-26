import { queryOptions, useQueries, useSuspenseQuery } from "@tanstack/react-query";
import type { Cartao } from "../nucleo/cartoes.ts";
import type { Disciplina, Letra, ResumoQuestao } from "../nucleo/tipos.ts";

export interface Edicao {
  id: string; ano: number; numero: number; banca: string; data_prova: string; reaplicacao: boolean; fonte_url: string;
  pdf_url: string; gabarito_status: string; total: number; anuladas: number; a_conferir: number; ordem_sorteada: boolean;
}
export interface Tema { slug: string; nome: string; disciplina: string; /** Vezes nas provas da FGV. */ caiu: number; aula: boolean }
export interface Aula { disciplina: string; texto_md: string; exemplo_md: string; fontes: string[] }
export interface Norma { nome: string; assunto: string; versao: string | null; url: string }
export interface Estudo {
  aulas: Record<string, Aula>; edital: Record<string, { referencia: string; texto: string }>;
  glossario: { termo: string; texto: string }[]; normas: { consultado_em: string; normas: Norma[] };
}
export interface DataPrevista { edicao: string; data_prova: string; inscricao_inicio: string | null; inscricao_fim: string | null; status_data: "prevista" | "confirmada"; fonte_url: string }
export interface Indice {
  edicoes: Edicao[]; questoes: ResumoQuestao[]; disciplinas: Disciplina[]; temas: Tema[]; calendario: DataPrevista[];
}
export type TabelaDados =
  | { tipo?: undefined; cabecalho: number; linhas: string[][]; mesclas?: [number, number, number, number][] }
  | { tipo: "texto_numerado"; linhas: [string, string][] };
/** As letras são as da prova oficial. */
export interface Comentario { certa: string; erradas: Partial<Record<Letra, string>>; conta?: string; norma?: string; /** Dia em que uma pessoa conferiu. */ revisado?: string }
export interface Questao extends Omit<ResumoQuestao, "banca" | "ano" | "status"> {
  numero: number; apoio_md: string | null; enunciado_md: string; alternativas: Record<Letra, string>;
  tabelas: TabelaDados[]; figuras: { alt: string; url: string }[]; recorte_url: string; gabarito: Letra | null;
  ordem_sorteada: boolean; tema_relacionado: string | null; normas: string[]; vigencia_motivo: string | null;
  comentario?: Comentario; /** O comentário chegou a outra resposta e espera uma pessoa conferir. */ revisar_comentario?: true;
}

async function json<T>(caminho: string): Promise<T> {
  const r = await fetch(`/conteudo/${caminho}`);
  // O servidor devolve a página inicial para endereço que não existe.
  if (!r.ok || !r.headers.get("content-type")?.includes("json")) throw new Error(`conteúdo ${caminho}: ${r.status}`);
  return r.json();
}

const sempre = { staleTime: Infinity, gcTime: Infinity };
export const consultaIndice = queryOptions({ queryKey: ["indice"], queryFn: () => json<Indice>("indice.json"), ...sempre });
export const consultaProva = (id: string) =>
  queryOptions({ queryKey: ["prova", id], queryFn: () => json<Questao[]>(`provas/${id}.json`), ...sempre });

export const consultaEstudo = queryOptions({ queryKey: ["estudo"], queryFn: () => json<Estudo>("estudo.json"), ...sempre });
export const consultaCartoes = queryOptions({ queryKey: ["cartoes"], queryFn: () => json<Cartao[]>("cartoes.json"), ...sempre });
export interface GuiaCarteirinha {
  consultado_em: string; fontes: { nome: string; url: string }[]; crcs: [string, string, string][];
  grupos: { nome: string; passos: { id: string; titulo: string; texto: string; url?: string; link?: string }[] }[];
}
export const consultaCarteirinha = queryOptions({ queryKey: ["carteirinha"], queryFn: () => json<GuiaCarteirinha>("carteirinha.json"), ...sempre });
export const useConteudoDeEstudo = () => useSuspenseQuery(consultaEstudo).data;

export const useIndice = () => useSuspenseQuery(consultaIndice).data;

export const edicaoDaQuestao = (id: string) => id.slice(0, id.lastIndexOf("-"));

/** Carrega só as provas de onde saíram as questões do simulado. */
export function useQuestoes(ids: readonly string[]) {
  const provas = [...new Set(ids.map(edicaoDaQuestao))];
  return useQueries({
    queries: provas.map(consultaProva),
    combine: (rs) => ({
      erro: rs.find((r) => r.error)?.error ?? null,
      tentarDeNovo: () => rs.forEach((r) => r.error && r.refetch()),
      questoes: rs.every((r) => r.data) ? new Map(rs.flatMap((r) => r.data!.map((q) => [q.id, q] as const))) : null,
    }),
  });
}

export const urlRecorte = (caminho: string) => `${import.meta.env.VITE_RECORTES_URL || "/recortes"}/${caminho}`;
export const urlFigura = (caminho: string) => `/conteudo/figuras/${caminho}`;

const CURTOS: Record<string, string> = {
  "contabilidade-geral": "Geral", custos: "Custos", "setor-publico": "Setor Público", gerencial: "Gerencial",
  controladoria: "Controladoria", direito: "Direito", "matematica-estatistica": "Matemática", teoria: "Teoria",
  etica: "Ética", "principios-nbc": "Normas", auditoria: "Auditoria", pericia: "Perícia", portugues: "Português",
};
export const nomeCurto = (slug: string) => CURTOS[slug] ?? slug;

export const dataBR = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");
/** Dias de calendário no fuso de quem estuda. */
export function diasAte(iso: string, hoje = new Date()): number {
  const [a, m, d] = iso.split("-").map(Number);
  return Math.round((Date.UTC(a, m - 1, d) - Date.UTC(hoje.getFullYear(), hoje.getMonth(), hoje.getDate())) / 86_400_000);
}
export const nomeEdicao = (e: Edicao) => `${e.numero}ª edição de ${e.ano}${e.reaplicacao ? " (reaplicação no RS)" : ""}`;
