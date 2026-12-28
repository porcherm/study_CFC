/** O que a pessoa estuda e anota, e o que se conclui disso. */
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";
import { revisaoNova, vencidos, type Cartao, type Revisao } from "../nucleo/cartoes.ts";
import { chaveDia, diasEntre, somarDias } from "../nucleo/dias.ts";
import { acertoEsperado, diasSeguidos, dominioPor, estadoSugerido, media, porDia, type Dominio, type EstadoTopico } from "../nucleo/dominio.ts";
import { andamento } from "../nucleo/desafios.ts";
import { cadernoDeErros, type ErroAberto, type Evento, type Motivo } from "../nucleo/erros.ts";
import { montarPlano, tamanhoDaReta, type Bloco, type DiaDoPlano } from "../nucleo/plano.ts";
import { consultaCartoes, useIndice, type Indice } from "./conteudo.ts";
import { guardado } from "./guardado.ts";
import { eventosDe, useSessoes, type Sessao } from "./sessoes.ts";

/** Favoritas, por questão. O valor é o instante em que foi marcada. */
export const favoritos = guardado<Record<string, number>>("favoritos", {});
/** Anotações: "q:<questão>" ou "t:<tema>". */
export const notas = guardado<Record<string, string>>("notas", {});
export type Grifo = { campo: string; ini: number; texto: string };
export const grifos = guardado<Record<string, Grifo[]>>("grifos", {});
export const motivos = guardado<Record<string, Motivo>>("motivos", {});
export const proprios = guardado<{ lista: Cartao[] }>("cartoes", { lista: [] });
export const revisoes = guardado<Record<string, Revisao>>("revisoes", {});
export const topicos = guardado<{ estado: Record<string, EstadoTopico>; lidas: Record<string, number> }>("topicos", { estado: {}, lidas: {} });
export const avulsas = guardado<{ lista: Evento[] }>("avulsas", { lista: [] });
export const meta = guardado<{ questoes: number }>("meta", { questoes: 10 });
export const lembretes = guardado<{ avisar: boolean; hora: string }>("lembretes", { avisar: true, hora: "19:00" });
export const carteirinha = guardado<{ feitos: string[]; uf: string }>("carteirinha", { feitos: [], uf: "" });
export type Fase = "comecando" | "revisando" | "refazendo";
/** Respostas da primeira visita. */
export const perfil = guardado<{ fase: Fase | null; pulou: boolean }>("perfil", { fase: null, pulou: false });
/** Versão dos termos e do aviso de privacidade que a pessoa aceitou. Mude VERSAO quando o texto mudar de verdade: o site pede de novo. */
export const VERSAO = "2026-12-27";
export const aceite = guardado<{ versao: string; em: number }>("aceite", { versao: "", em: 0 });
export const aceitar = () => aceite.mudar(() => ({ versao: VERSAO, em: Date.now() }));
/** Meta de questões de cada desafio, por "<segunda-feira>|<disciplina>". O que foi feito sai das respostas. */
export const desafios = guardado<Record<string, number>>("desafios", {});
export interface PlanoSalvo {
  prova: string; minutos: number[]; reta: number; feitos: Record<string, number>;
  /** O dia de hoje fica fixo, para o plano não mudar enquanto se estuda. */
  hoje: { dia: string; blocos: Bloco[]; prontos: number[] } | null;
}
/** Cartões revisados por dia. A revisão só guarda a última data de cada um. */
export const diario = guardado<Record<string, number>>("diario", {});
export const plano = guardado<{ atual: PlanoSalvo | null }>("plano", { atual: null });

export const alternar = (id: string) => favoritos.mudar(({ [id]: tinha, ...resto }) => (tinha ? resto : { ...resto, [id]: Date.now() }));
export const anotar = (alvo: string, texto: string) => notas.mudar(({ [alvo]: _, ...resto }) => (texto.trim() ? { ...resto, [alvo]: texto } : resto));

export const BARALHO_DE_ERROS = "Questões que errei";
export const idDoCartao = (questao: string) => `q-${questao}`;
export function criarCartoesDeQuestoes(ids: readonly string[], temaDe: (id: string) => string | undefined): number {
  const tem = new Set(proprios.ler().lista.map((c) => c.id)), novos = ids.filter((id) => !tem.has(idDoCartao(id)));
  if (!novos.length) return 0;
  proprios.mudar(({ lista }) => ({ lista: [...lista, ...novos.map((q): Cartao => ({ id: idDoCartao(q), tipo: "questao", baralho: BARALHO_DE_ERROS, tema: temaDe(q), frente: "", verso: "", questao: q }))] }));
  revisoes.mudar((r) => ({ ...r, ...Object.fromEntries(novos.map((q) => [idDoCartao(q), revisaoNova(idDoCartao(q), Date.now())])) }));
  return novos.length;
}
export function excluirCartao(id: string) {
  proprios.mudar(({ lista }) => ({ lista: lista.filter((c) => c.id !== id) }));
  revisoes.mudar(({ [id]: _, ...resto }) => resto);
}

export interface Resumo {
  eventos: Evento[]; caderno: Map<string, ErroAberto>; errosDeHoje: string[];
  porDisciplina: Map<string, Dominio>; porTema: Map<string, Dominio>; media: number;
  /** Peso do tema na prova: o da disciplina, dividido conforme cada tema caiu na FGV. */
  peso: Record<string, number>; esperado: Record<string, number>;
}
function resumir(sessoes: readonly Sessao[], soltas: readonly Evento[], indice: Indice, hoje: string): Resumo {
  const eventos = [...eventosDe(sessoes), ...soltas].sort((a, b) => a.em - b.em);
  const q = new Map(indice.questoes.map((x) => [x.id, x]));
  const porDisciplina = dominioPor(eventos, (id) => q.get(id)?.disciplina), porTema = dominioPor(eventos, (id) => q.get(id)?.tema);
  const caderno = cadernoDeErros(eventos.filter((e) => q.has(e.id))), geral = media(porDisciplina.values());
  const peso: Record<string, number> = {}, esperado: Record<string, number> = {};
  for (const d of indice.disciplinas) {
    const temas = indice.temas.filter((t) => t.disciplina === d.slug), soma = temas.reduce((s, t) => s + t.caiu + 0.3, 0);
    const daDisciplina = acertoEsperado(porDisciplina.get(d.slug), geral);
    for (const t of temas) {
      peso[t.slug] = (d.peso_simulado * (t.caiu + 0.3)) / soma;
      esperado[t.slug] = acertoEsperado(porTema.get(t.slug), daDisciplina);
    }
  }
  const errosDeHoje = [...caderno.values()].filter((e) => e.proxima <= hoje).sort((a, b) => a.proxima.localeCompare(b.proxima)).map((e) => e.id);
  return { eventos, caderno, errosDeHoje, porDisciplina, porTema, media: geral, peso, esperado };
}
export function useResumo(): Resumo {
  const sessoes = useSessoes(), { lista } = avulsas.usar(), indice = useIndice(), hoje = chaveDia(Date.now());
  return useMemo(() => resumir(sessoes, lista, indice, hoje), [sessoes, lista, indice, hoje]);
}

export function useEstados(r: Resumo): (slug: string) => EstadoTopico {
  const { estado, lidas } = topicos.usar();
  return (slug) => estado[slug] ?? estadoSugerido(r.porTema.get(slug), slug in lidas);
}

export function useCartoes() {
  const prontos = useSuspenseQuery(consultaCartoes).data, { lista } = proprios.usar();
  return useMemo(() => [...lista, ...prontos], [prontos, lista]);
}
/** Quantos cartões vencem agora. Não trava a tela enquanto os baralhos carregam. */
export function useVencidos(): number {
  const prontos = useQuery(consultaCartoes).data, { lista } = proprios.usar(), r = revisoes.usar();
  return vencidos(r, [...lista, ...(prontos ?? [])].map((c) => c.id), Date.now()).length;
}

/** Questões e cartões por dia, e os dias seguidos de estudo. */
export function useAtividade() {
  const sessoes = useSessoes(), { lista } = avulsas.usar(), cartoes = diario.usar();
  return useMemo(() => {
    const respostas = sessoes.flatMap((s) => Object.values(s.respostas).flatMap((r) => (r.letra && r.em ? [r.em] : [])));
    const questoes = porDia([...respostas, ...lista.map((e) => e.em)]), hoje = chaveDia(Date.now());
    const total = (dia: string) => (questoes.get(dia) ?? 0) + (cartoes[dia] ?? 0);
    const dias = new Set([...questoes.keys(), ...Object.keys(cartoes)]);
    return { questoesHoje: questoes.get(hoje) ?? 0, total, dias, seguidos: diasSeguidos(dias, hoje) };
  }, [sessoes, lista, cartoes]);
}

export function useDesafios(r: Resumo) {
  const metas = desafios.usar(), { questoes } = useIndice();
  return useMemo(() => { const d = new Map(questoes.map((q) => [q.id, q.disciplina])); return andamento(metas, r.eventos, (id) => d.get(id)); }, [metas, questoes, r.eventos]);
}

/** Quanto vale praticar cada tema agora: peso na prova × o que falta dominar. */
export const prioridadeDe = (r: Resumo) => Object.fromEntries(Object.entries(r.peso).map(([t, p]) => [t, p * (1.2 - r.esperado[t])]));

/** O plano salvo e os dias até a prova. O dia de hoje fica como foi montado; os outros se ajustam ao que foi feito. */
export function usePlano(r: Resumo): { atual: PlanoSalvo | null; dias: DiaDoPlano[] } {
  const { atual } = plano.usar(), { temas } = useIndice(), hoje = chaveDia(Date.now());
  const pedido = useMemo(() => atual && {
    prova: atual.prova, minutos: atual.minutos, reta: atual.reta, feitos: atual.feitos,
    temas: temas.map((t) => ({ slug: t.slug, disciplina: t.disciplina, peso: r.peso[t.slug], dominio: r.esperado[t.slug] })),
  }, [atual, temas, r]);
  const fixo = atual?.hoje?.dia === hoje ? atual.hoje : null;
  useEffect(() => {
    if (pedido && !fixo && pedido.prova > hoje)
      plano.mudar((p) => ({ atual: p.atual && { ...p.atual, hoje: { dia: hoje, blocos: montarPlano({ ...pedido, hoje })[0].blocos, prontos: [] } } }));
  }, [pedido, fixo, hoje]);
  const dias = useMemo(() => {
    if (!pedido || pedido.prova <= hoje) return [];
    const [primeiro] = montarPlano({ ...pedido, hoje });
    const blocos = fixo?.blocos ?? primeiro.blocos, feitos = { ...pedido.feitos };
    // Os blocos de hoje contam como feitos para os próximos dias não repetirem o mesmo tema.
    blocos.forEach((b, i) => { if (b.tipo === "tema" && !fixo?.prontos.includes(i)) feitos[b.tema] = (feitos[b.tema] ?? 0) + b.minutos; });
    return [{ ...primeiro, blocos }, ...montarPlano({ ...pedido, feitos, hoje: somarDias(hoje, 1) })];
  }, [pedido, fixo, hoje]);
  return { atual, dias };
}
/** Guarda a data e o tempo livre, de domingo a sábado. O que já foi estudado continua valendo. */
export function salvarPlano(prova: string, minutos: number[]) {
  plano.mudar(({ atual: a }) => ({ atual: { prova, minutos, reta: a?.prova === prova ? a.reta : tamanhoDaReta(diasEntre(chaveDia(Date.now()), prova)), feitos: a?.feitos ?? {}, hoje: null } }));
}
export function marcarBloco(i: number, feito: boolean) {
  plano.mudar(({ atual: a }) => {
    if (!a?.hoje || a.hoje.prontos.includes(i) === feito) return { atual: a };
    const b = a.hoje.blocos[i], feitos = { ...a.feitos };
    if (b.tipo === "tema") feitos[b.tema] = Math.max(0, (feitos[b.tema] ?? 0) + (feito ? b.minutos : -b.minutos));
    return { atual: { ...a, feitos, hoje: { ...a.hoje, prontos: feito ? [...a.hoje.prontos, i] : a.hoje.prontos.filter((x) => x !== i) } } };
  });
}
