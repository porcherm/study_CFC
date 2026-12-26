/**
 * Cronômetro guardado como instantes, e não como contagem: recarregar a página ou bloquear o celular
 * não muda o tempo restante. Todos os valores estão em milissegundos.
 */
export interface Cronometro {
  limite: number;
  iniciadoEm: number;
  /** Tempo total já passado em pausas encerradas. */
  pausado: number;
  /** Instante da pausa atual, ou nulo se está correndo. */
  pausadoEm: number | null;
  permitePausa: boolean;
}

const MINUTO = 60_000;
export const AVISOS_MINUTOS = [30, 10] as const;

export const iniciar = (minutos: number, agora: number, permitePausa: boolean): Cronometro =>
  ({ limite: minutos * MINUTO, iniciadoEm: agora, pausado: 0, pausadoEm: null, permitePausa });

export function restante(c: Cronometro, agora: number): number {
  const decorrido = (c.pausadoEm ?? agora) - c.iniciadoEm - c.pausado;
  return Math.min(c.limite, Math.max(0, c.limite - decorrido));
}

export const pausar = (c: Cronometro, agora: number): Cronometro =>
  c.permitePausa && c.pausadoEm === null && restante(c, agora) > 0 ? { ...c, pausadoEm: agora } : c;

export const retomar = (c: Cronometro, agora: number): Cronometro =>
  c.pausadoEm === null ? c : { ...c, pausado: c.pausado + Math.max(0, agora - c.pausadoEm), pausadoEm: null };

/** Avisos cruzados entre duas leituras. Aviso maior ou igual ao tempo total não faz sentido e não aparece. */
export const avisosEntre = (c: Cronometro, antes: number, depois: number): number[] =>
  AVISOS_MINUTOS.filter((m) => m * MINUTO < c.limite && antes > m * MINUTO && depois <= m * MINUTO);

export function formatar(ms: number): string {
  const s = Math.ceil(ms / 1000);
  const dois = (n: number) => String(n).padStart(2, "0");
  return `${Math.floor(s / 3600)}:${dois(Math.floor(s / 60) % 60)}:${dois(s % 60)}`;
}
