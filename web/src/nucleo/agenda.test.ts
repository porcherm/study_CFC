import { expect, test } from "vitest";
import { arquivoDeAgenda, avisoDeInscricao, lembreteDeRevisao, lembretesDaProva, linkDoGoogle } from "./agenda.ts";

const c = { edicao: "2027.1", data_prova: "2027-03-14", inscricao_inicio: "2027-01-26", inscricao_fim: "2027-02-25", status_data: "prevista", fonte_url: "https://cfc.org.br/x" } as const;

test("agenda: datas, avisos às 9h, repetição até a véspera e linhas de até 75 bytes", () => {
  const ls = [...lembretesDaProva(c, "2026-12-26"), lembreteDeRevisao("19:30", c.data_prova, "2026-12-26", "http://localhost")];
  const ics = arquivoDeAgenda(ls, new Date("2026-12-26T12:00:00Z")), inteiro = ics.replaceAll("\r\n ", "");
  expect(ls.map((l) => l.id)).toEqual(["2027.1-abre", "2027.1-fecha", "2027.1-prova", "revisao"]);
  expect(inteiro).toContain("DTSTART;VALUE=DATE:20270314\r\nDTEND;VALUE=DATE:20270315");
  expect(inteiro).toContain("TRIGGER:-PT159H"); // 7 dias antes, às 9h
  expect(inteiro).toContain("TRIGGER:-PT15H"); // véspera, às 9h
  expect(inteiro).toContain("DTSTART:20261226T193000\r\nDTEND:20261226T195000\r\nRRULE:FREQ=DAILY;UNTIL=20270313T235959");
  expect(inteiro).toContain("SUMMARY:Exame de Suficiência (data prevista)");
  for (const l of ics.split("\r\n")) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
  expect(ics.replaceAll("\r\n", "")).not.toMatch(/[\r\n]/);
  expect(new URL(linkDoGoogle(ls[3])).searchParams.get("recur")).toBe("RRULE:FREQ=DAILY;UNTIL=20270313T235959");
});

test("agenda: não cria lembrete do que já passou nem de data que não existe", () => {
  expect(lembretesDaProva(c, "2027-02-26").map((l) => l.id)).toEqual(["2027.1-prova"]);
  expect(lembretesDaProva({ ...c, inscricao_inicio: null, inscricao_fim: null }, "2026-12-26")).toHaveLength(1);
});

test("aviso de inscrição: 30 dias antes, durante e nunca depois", () => {
  expect(["2026-12-26", "2026-12-27", "2027-01-26", "2027-02-25", "2027-02-26"].map((d) => avisoDeInscricao(c, d))).toEqual([null, "abre", "aberta", "aberta", null]);
});
