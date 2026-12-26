/** Lembretes no formato de agenda (iCalendar, RFC 5545), que avisam mesmo com o site fechado. */
import { somarDias } from "./dias.ts";

export interface Lembrete {
  id: string; titulo: string; texto: string; /** AAAA-MM-DD */ dia: string;
  /** Com hora, repete todo dia até a data (sem ela). Sem hora, ocupa o dia inteiro. */
  diario?: { hora: string; antesDe: string };
  /** Dias de antecedência dos avisos, sempre às 9h. */ avisos?: number[];
}
interface Datas { edicao: string; data_prova: string; inscricao_inicio: string | null; inscricao_fim: string | null; status_data: "prevista" | "confirmada"; fonte_url: string }

export function lembretesDaProva(c: Datas, hoje: string): Lembrete[] {
  const prevista = c.status_data === "prevista" ? " (data prevista)" : "", texto = `Confirme no site oficial: ${c.fonte_url}`;
  const evento = (id: string, titulo: string, dia: string | null, avisos: number[]): Lembrete[] =>
    dia && dia >= hoje ? [{ id: `${c.edicao}-${id}`, titulo: `${titulo}${prevista}`, texto, dia, avisos }] : [];
  return [
    ...evento("abre", "Abrem as inscrições do Exame de Suficiência", c.inscricao_inicio, [0]),
    ...evento("fecha", "Último dia de inscrição no Exame de Suficiência", c.inscricao_fim, [3, 0]),
    ...evento("prova", "Exame de Suficiência", c.data_prova, [7, 1]),
  ];
}
export const lembreteDeRevisao = (hora: string, prova: string, hoje: string, endereco: string): Lembrete =>
  ({ id: "revisao", titulo: "Revisar cartões e erros do dia", texto: `Abrir: ${endereco}/inicio`, dia: hoje, diario: { hora, antesDe: prova } });

const junto = (dia: string) => dia.replaceAll("-", "");
const inicioEFim = (l: Lembrete) => {
  if (!l.diario) return [junto(l.dia), junto(somarDias(l.dia, 1))];
  const [h, m] = l.diario.hora.split(":").map(Number), fim = Math.min(h * 60 + m + 20, 1439);
  const t = (min: number) => `${junto(l.dia)}T${String(Math.floor(min / 60)).padStart(2, "0")}${String(min % 60).padStart(2, "0")}00`;
  return [t(h * 60 + m), t(fim)];
};
const repete = (l: Lembrete) => (l.diario ? `RRULE:FREQ=DAILY;UNTIL=${junto(somarDias(l.diario.antesDe, -1))}T235959` : null);

/** Linha de no máximo 75 bytes; a continuação começa com espaço. */
function dobrar(linha: string): string {
  let saida = "", usado = 0;
  for (const letra of linha) {
    const n = new TextEncoder().encode(letra).length;
    if (usado + n > 74) { saida += "\r\n "; usado = 1; }
    saida += letra; usado += n;
  }
  return saida;
}
const escapar = (t: string) => t.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");

export function arquivoDeAgenda(lembretes: readonly Lembrete[], agora: Date): string {
  const carimbo = agora.toISOString().replace(/[-:]|\.\d+/g, "");
  const linhas = lembretes.flatMap((l) => {
    const [ini, fim] = inicioEFim(l), tipo = l.diario ? "" : ";VALUE=DATE", regra = repete(l);
    // O dia inteiro começa à meia-noite: 9h do dia do aviso é "9 menos 24 por dia" horas a partir dali.
    const gatilhos = l.diario ? ["PT0M"] : (l.avisos ?? []).map((d) => (d ? `-PT${d * 24 - 9}H` : "PT9H"));
    return [
      // O mesmo UID faz a agenda atualizar o lembrete, em vez de repetir, quando o arquivo é aberto de novo.
      "BEGIN:VEVENT", `UID:${l.id}@estudo-exame-suficiencia`, `DTSTAMP:${carimbo}`, `DTSTART${tipo}:${ini}`, `DTEND${tipo}:${fim}`, ...(regra ? [regra] : []),
      `SUMMARY:${escapar(l.titulo)}`, `DESCRIPTION:${escapar(l.texto)}`, "TRANSP:TRANSPARENT",
      ...gatilhos.flatMap((g) => ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${escapar(l.titulo)}`, `TRIGGER:${g}`, "END:VALARM"]), "END:VEVENT",
    ];
  });
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Estudo para o Exame de Suficiencia//PT", ...linhas, "END:VCALENDAR"].map(dobrar).join("\r\n") + "\r\n";
}

export function linkDoGoogle(l: Lembrete): string {
  const u = new URL("https://calendar.google.com/calendar/render"), regra = repete(l);
  for (const [k, v] of Object.entries({ action: "TEMPLATE", text: l.titulo, dates: inicioEFim(l).join("/"), details: l.texto, ...(regra && { recur: regra }) })) u.searchParams.set(k, v);
  return u.href;
}

/** Situação da inscrição para o aviso do Início. Nulo: nada a avisar. */
export function avisoDeInscricao(c: Datas, hoje: string): "abre" | "aberta" | null {
  if (!c.inscricao_inicio || !c.inscricao_fim || hoje > c.inscricao_fim) return null;
  return hoje >= c.inscricao_inicio ? "aberta" : somarDias(hoje, 30) >= c.inscricao_inicio ? "abre" : null;
}
