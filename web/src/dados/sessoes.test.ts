import { expect, test } from "vitest";
import { historico, minutosPara, respondidasHoje, ultimosSimulados, type Sessao } from "./sessoes.ts";

const s = (x: Partial<Sessao>) => ({ modo: "rapido", ids: [], respostas: {}, resultado: null, ...x }) as Sessao;
const resultado = (situacao: object) => ({ situacao }) as Sessao["resultado"];

test("tempo segue o ritmo da prova", () => {
  expect([5, 10, 50].map(minutosPara)).toEqual([24, 48, 240]);
});

test("histórico usa a correção mais recente de cada questão", () => {
  const antiga = s({ ids: ["a", "b"], respostas: { a: { letra: "A" }, b: { letra: "B", confianca: "chute" } } as never, resultado: resultado({ a: "errada", b: "certa" }) });
  const nova = s({ ids: ["a", "c"], respostas: { a: { letra: "C" } } as never, resultado: resultado({ a: "certa", c: "em_branco" }) });
  const h = historico([nova, antiga]);
  expect([...h.vistas].sort()).toEqual(["a", "b"]);
  expect([...h.erradas]).toEqual(["c"]);
  expect([...h.chutadas]).toEqual(["b"]);
});

test("só os 3 últimos simulados contam para evitar repetição", () => {
  const lista = [s({ modo: "oficial", ids: ["x"] }), ...["1", "2", "3", "4"].map((i) => s({ ids: [i] }))];
  expect(ultimosSimulados(lista)).toEqual(["1", "2", "3"]);
});

test("respondidas hoje ignora outros dias", () => {
  const agora = new Date(2027, 0, 2, 9);
  const r = { a: { letra: "A", em: +agora }, b: { letra: "A", em: +new Date(2027, 0, 1, 23) }, c: { letra: null, em: +agora } } as never;
  expect(respondidasHoje([s({ respostas: r })], agora)).toBe(1);
});
