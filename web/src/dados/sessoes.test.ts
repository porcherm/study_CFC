import { expect, test } from "vitest";
import { lerLado } from "./baralhos.ts";
import { procurar, semMarcas } from "./busca.ts";
import { fazerLink, lerLink } from "./link.ts";
import { eventosDe, historico, minutosPara, ultimosSimulados, type Sessao } from "./sessoes.ts";

const s = (x: Partial<Sessao>) => ({ modo: "rapido", ids: [], respostas: {}, resultado: null, ...x }) as Sessao;
const resultado = (situacao: object) => ({ situacao }) as Sessao["resultado"];

test("tempo segue o ritmo da prova", () => {
  expect([5, 10, 50].map(minutosPara)).toEqual([24, 48, 240]);
});

test("histórico usa a correção mais recente de cada questão", () => {
  const antiga = s({ ids: ["a", "b"], finalizadaEm: 2, respostas: { a: { letra: "A", em: 1 }, b: { letra: "B", em: 1, confianca: "chute" } } as never, resultado: resultado({ a: "errada", b: "certa" }) });
  const nova = s({ ids: ["a", "c"], finalizadaEm: 4, respostas: { a: { letra: "C", em: 3 } } as never, resultado: resultado({ a: "certa", c: "em_branco" }) });
  const h = historico([nova, antiga]);
  expect([...h.vistas].sort()).toEqual(["a", "b"]);
  expect([...h.erradas]).toEqual(["c"]);
  expect([...h.chutadas]).toEqual(["b"]);
  // Questão aberta pela busca vale igual: "b" foi errada e "c", acertada.
  const comAvulsas = historico([nova, antiga], [{ id: "b", em: 5, certa: false }, { id: "c", em: 6, certa: true }]);
  expect([...comAvulsas.erradas]).toEqual(["b"]); expect([...comAvulsas.vistas].sort()).toEqual(["a", "b", "c"]);
});

test("só os 3 últimos simulados contam para evitar repetição", () => {
  const lista = [s({ modo: "oficial", ids: ["x"] }), ...["1", "2", "3", "4"].map((i) => s({ ids: [i] }))];
  expect(ultimosSimulados(lista)).toEqual(["1", "2", "3"]);
});

test("eventos: conta o que foi conferido no treino e ignora branco e anulada", () => {
  const treino = s({ ids: ["a", "b"], respostas: { a: { letra: "A", em: 5, segundos: 9 }, b: { letra: "B", em: 6 } } as never, acertos: { a: false } });
  const feita = s({ ids: ["c", "d", "e"], respostas: { c: { letra: "A", em: 7, confianca: "chute" }, d: { letra: "A", em: 8 } } as never, resultado: resultado({ c: "certa", d: "anulada", e: "em_branco" }) });
  expect(eventosDe([treino, feita])).toEqual([
    { id: "a", em: 5, certa: false, chute: false, segundos: 9 }, { id: "c", em: 7, certa: true, chute: true, segundos: undefined },
  ]);
});

const banco = ["2026.2-01", "2026.2-02"].map((id) => ({ id, status: "valida" })) as never;
test("link compartilhado leva as mesmas questões, a semente, o tempo e o modo", () => {
  const link = fazerLink(s({ id: "x", ids: ["2026.2-02", "2026.2-01"], real: true, pedido: { semente: "abc", quantidade: 2 }, cronometro: { limite: 600_000 } as never }), "http://a");
  expect(lerLink(new URL(link).searchParams, banco)).toEqual({ ids: ["2026.2-02", "2026.2-01"], faltam: 0, semente: "abc", minutos: 10, real: true });
});
test("link estragado é recusado e questão que não existe fica de fora", () => {
  const ler = (q: string) => lerLink(new URLSearchParams(q), banco);
  expect(ler("q=2026.2-01_9999.1-01_2026.2-01&s=abc&m=10")).toMatchObject({ ids: ["2026.2-01"], faltam: 1 });
  for (const ruim of ["q=x&s=abc&m=10", "q=2026.2-01&s=<b>&m=10", "q=2026.2-01&s=abc&m=0", "q=2026.2-01&s=abc", "q=2026.2-01&s=abc&m=9999"]) expect(ler(ruim)).toBeNull();
});

test("lançamento digitado: conta e valor em cada linha", () => {
  expect(lerLado("Caixa 1.000,00\n Descontos obtidos R$ 50 ")).toEqual([["Caixa", "1.000,00"], ["Descontos obtidos", "50"]]);
  expect(lerLado("Caixa")).toBeNull(); expect(lerLado("")).toBeNull();
});
test("busca ignora acento e marcação", () => {
  expect(procurar("deprecIAÇÃO mensal")("A depreciacao do mês é mensal")).toBe(true); expect(procurar("juros mora")("juros")).toBe(false);
  expect(semMarcas("**A** {{tabela:1}} <u>b</u> 10\\%")).toBe("A b 10%");
});
