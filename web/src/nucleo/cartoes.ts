import { DefaultScheduler, type DefaultSchedulerCard, type Grade } from "ts-fsrs";

export type TipoCartao = "conceito" | "formula" | "norma" | "lacuna" | "lancamento" | "questao";
export const TIPOS: [TipoCartao, string][] = [
  ["conceito", "Conceito"], ["formula", "Fórmula"], ["norma", "Norma"], ["lacuna", "Lacuna"], ["lancamento", "Lançamento"],
];
/** Conta e valor, já no formato de leitura. */
export type Lado = [conta: string, valor: string][];
export interface Cartao {
  id: string; tipo: TipoCartao;
  /** Baralho: a disciplina, nos prontos, ou o nome que a pessoa deu. */
  baralho: string; tema?: string;
  /** Na lacuna, o trecho escondido fica entre chaves duplas. */
  frente: string; verso: string;
  debito?: Lado; credito?: Lado;
  /** Cartão feito de um erro: frente e verso saem da própria questão. */
  questao?: string;
}

type Estado = DefaultSchedulerCard;
/** Estado do FSRS como fica salvo: datas em milissegundos e sem o identificador, que é a chave. */
export type Revisao = Omit<Estado, "dueAt" | "lastReviewAt" | "cardId"> & { proxima: number; ultima: number | null };

export type Nota = 1 | 2 | 3 | 4;
export const NOTAS: [Nota, string][] = [[1, "Errei"], [2, "Difícil"], [3, "Bom"], [4, "Fácil"]];

/**
 * Versão fixa: trocar o modelo mudaria as datas de quem já estuda. O FSRS-6 repete mais no começo que o 7, e o teto de
 * 60 dias garante que todo cartão volte antes da prova, que acontece a cada 4 meses.
 */
const agenda = await DefaultScheduler({
  version: "FSRS-6", desiredRetention: 0.9, maximumInterval: 60, enableShortTerm: true, learningSteps: ["1m", "10m"], relearningSteps: ["10m"],
});

const abrir = (id: string, r: Revisao | undefined, agora: number): Estado => {
  if (!r) return { ...agenda.newCard({ now: new Date(agora) }), cardId: id } as Estado;
  const { proxima, ultima, ...resto } = r;
  return { ...resto, cardId: id, dueAt: new Date(proxima), lastReviewAt: ultima === null ? null : new Date(ultima) } as Estado;
};
const fechar = ({ dueAt, lastReviewAt, cardId: _, ...resto }: Estado): Revisao =>
  ({ ...resto, proxima: +dueAt, ultima: lastReviewAt ? +lastReviewAt : null }) as Revisao;

export const avaliar = (id: string, r: Revisao | undefined, nota: Nota, agora: number): Revisao =>
  fechar(agenda.review({ card: abrir(id, r, agora), grade: nota as Grade, now: new Date(agora) }).card as Estado);

/** Quando o cartão volta em cada botão. */
export const previa = (id: string, r: Revisao | undefined, agora: number): Record<Nota, number> =>
  Object.fromEntries(NOTAS.map(([n]) => [n, avaliar(id, r, n, agora).proxima])) as Record<Nota, number>;

/** Cartão recém-criado de um erro: vence já, e só entra na agenda depois da primeira resposta. */
export const revisaoNova = (id: string, agora: number): Revisao => fechar(abrir(id, undefined, agora));

export function intervalo(ms: number): string {
  const min = Math.max(1, Math.round(ms / 60_000));
  if (min < 60) return `${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h`;
  const d = Math.round(h / 24);
  if (d < 31) return d === 1 ? "1 dia" : `${d} dias`;
  const m = Math.round(d / 30.4);
  return m < 12 ? (m === 1 ? "1 mês" : `${m} meses`) : `${(d / 365).toFixed(1).replace(".", ",").replace(",0", "")} ${d < 700 ? "ano" : "anos"}`;
}

export const vencidos = (revisoes: Readonly<Record<string, Revisao>>, ids: Iterable<string>, agora: number): string[] =>
  [...ids].filter((id) => revisoes[id] && revisoes[id].proxima <= agora).sort((a, b) => revisoes[a].proxima - revisoes[b].proxima);

const LACUNA = /\{\{(.+?)\}\}/g;
export const temLacuna = (t: string) => /\{\{.+?\}\}/.test(t);
export const esconder = (t: string) => t.replace(LACUNA, "**[…]**");
export const revelar = (t: string) => t.replace(LACUNA, "**$1**");
