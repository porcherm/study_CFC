import { expect, test } from "vitest";
import { marca, unir } from "./unir.ts";

const j = JSON.stringify;
const junta = (chave: string, b: unknown, l: unknown, r: unknown) => {
  const s = (v: unknown) => (v === null ? null : j(v)), saida = unir(chave, marca(chave, s(b)), s(l), s(r));
  return saida === null ? null : JSON.parse(saida);
};

test("só um lado mudou: vale a mudança, inclusive apagar", () => {
  expect(junta("estudo:notas", { a: "1" }, { a: "1" }, { a: "2" })).toEqual({ a: "2" });
  expect(junta("estudo:notas", { a: "1" }, { a: "2" }, { a: "1" })).toEqual({ a: "2" });
  expect(junta("estudo:notas", { a: "1" }, null, { a: "1" })).toBeNull();
  expect(junta("sessao:x", { respostas: {} }, { respostas: {} }, null)).toBeNull();
});
test("os dois mudaram: junta por item e respeita o que foi apagado", () => {
  expect(junta("estudo:favoritos", { a: 1, b: 2 }, { b: 2, c: 3 }, { a: 1, b: 2, d: 4 })).toEqual({ b: 2, c: 3, d: 4 });
  expect(junta("estudo:notas", null, { a: "daqui" }, { b: "de lá" })).toEqual({ a: "daqui", b: "de lá" });
  // Apagado aqui e editado lá: fica o que foi editado.
  expect(junta("estudo:notas", { a: "1", b: "1" }, { b: "2" }, { a: "novo", b: "1" })).toEqual({ a: "novo", b: "2" });
});
test("listas: cartão pelo id, resposta avulsa inteira", () => {
  const c = (id: string, frente = "f") => ({ id, frente });
  expect(junta("estudo:cartoes", { lista: [c("1"), c("2")] }, { lista: [c("2", "editado"), c("3")] }, { lista: [c("1"), c("2"), c("4")] }).lista).toEqual([c("2", "editado"), c("3"), c("4")]);
  const e = (em: number) => ({ id: "2024.1-1", em, certa: true });
  expect(junta("estudo:avulsas", { lista: [e(1)] }, { lista: [e(1), e(2)] }, { lista: [e(1), e(3)] }).lista).toEqual([e(1), e(2), e(3)]);
  expect(junta("estudo:carteirinha", { feitos: ["a"], uf: "" }, { feitos: ["a", "b"], uf: "" }, { feitos: ["c", "a"], uf: "SP" })).toEqual({ feitos: ["a", "b", "c"], uf: "SP" });
});
test("contagem do dia soma, sem contar duas vezes", () => {
  expect(junta("estudo:diario", { d: 10 }, { d: 15 }, { d: 12, e: 1 })).toEqual({ d: 17, e: 1 });
});
test("revisão de cartão não mistura campos: vale a mais recente", () => {
  const b = { c: { ultima: 1, dias: 1 } }, l = { c: { ultima: 5, dias: 9 } }, r = { c: { ultima: 7, dias: 1 } };
  expect(junta("estudo:revisoes", b, l, r)).toEqual(r);
});
test("prova encerrada vence a aberta", () => {
  const aberta = { finalizadaEm: null, respostas: { a: 1, b: 1 } }, feita = { finalizadaEm: 9, respostas: { a: 1 } };
  expect(junta("sessao:x", { respostas: {} }, aberta, feita)).toEqual(feita);
  expect(junta("sessao:x", { respostas: {} }, feita, aberta)).toEqual(feita);
});
test("juntar de novo não muda nada", () => {
  const l = j({ d: 15 }), r = j({ d: 12 }), m = unir("estudo:diario", j({ d: 10 }), l, r);
  expect(unir("estudo:diario", m, m, m)).toBe(m);
});
test("plano: ao entrar na conta vale o de prova mais adiante; depois, o deste aparelho", () => {
  const p = (prova: string, reta = 0) => ({ atual: { prova, reta } }), nenhum = { atual: null };
  expect(junta("estudo:plano", null, p("2027-03-14"), p("2027-03-14", 9))).toEqual(p("2027-03-14", 9));
  expect(junta("estudo:plano", null, p("2027-03-14"), p("2026-09-20"))).toEqual(p("2027-03-14"));
  expect(junta("estudo:plano", null, p("2027-03-14"), nenhum)).toEqual(p("2027-03-14"));
  expect(junta("estudo:plano", null, nenhum, p("2026-09-20"))).toEqual(p("2026-09-20"));
  expect(junta("estudo:plano", nenhum, p("2027-03-14"), p("2027-09-19"))).toEqual(p("2027-03-14"));
});
