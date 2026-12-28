import { describe, expect, test } from "vitest";
import { avaliar, esconder, intervalo, previa, revelar, revisaoNova, vencidos } from "./cartoes.ts";
import { lerCsv, paraCsv } from "./csv.ts";
import { chaveDia, comoData, diasEntre, somarDias } from "./dias.ts";
import { diasSeguidos, dominioPor, estadoSugerido, projetar } from "./dominio.ts";
import { andamento, chaveDoDesafio, TODAS } from "./desafios.ts";
import { cadernoDeErros, type Evento } from "./erros.ts";
import { calcular, ler, mostrar, type Valores } from "./financeira.ts";
import { montarPlano, type TemaDoPlano } from "./plano.ts";
import { parecidas, sortearAdaptativo } from "./sorteio.ts";
import type { ResumoQuestao } from "./tipos.ts";

const em = (dia: string) => +comoData(dia);
const ev = (dia: string, certa: boolean, id = "q"): Evento => ({ id, em: em(dia), certa });

describe("caderno de erros", () => {
  test("volta em 1, 7 e 21 dias e sai com dois acertos seguidos", () => {
    const h = [ev("2027-01-01", false)];
    const proxima = () => cadernoDeErros(h).get("q")?.proxima;
    expect(proxima()).toBe("2027-01-02");
    h.push(ev("2027-01-02", true)); expect(proxima()).toBe("2027-01-09");
    h.push(ev("2027-01-09", false)); expect(proxima()).toBe("2027-01-30");
    h.push(ev("2027-01-30", true)); expect(proxima()).toBe("2027-02-20");
    h.push(ev("2027-02-21", true)); expect(proxima()).toBeUndefined();
  });
  test("acerto adiantado não conta e erro adiantado recomeça", () => {
    const h = [ev("2027-01-01", false), ev("2027-01-01", true)];
    expect(cadernoDeErros(h).get("q")).toMatchObject({ acertosSeguidos: 0, proxima: "2027-01-02" });
    h.push(ev("2027-01-02", true), ev("2027-01-04", false));
    expect(cadernoDeErros(h).get("q")).toMatchObject({ erros: 2, acertosSeguidos: 0, proxima: "2027-01-05" });
  });
  test("acerto sem erro anterior não entra", () => expect(cadernoDeErros([ev("2027-01-01", true)]).size).toBe(0));
});

describe("cartões", () => {
  const t0 = em("2027-01-01"), DIA = 86_400_000;
  test("cartão de erro vence já e reaparece na data marcada", () => {
    let r = revisaoNova("a", t0);
    expect(vencidos({ a: r }, ["a"], t0)).toEqual(["a"]);
    r = avaliar("a", r, 3, t0);
    for (let i = 0; i < 4; i++) {
      expect(vencidos({ a: r }, ["a"], r.proxima - 1)).toEqual([]);
      expect(vencidos({ a: r }, ["a"], r.proxima)).toEqual(["a"]);
      const antes = r.proxima - r.ultima!;
      r = avaliar("a", JSON.parse(JSON.stringify(r)), 3, r.proxima);
      expect(r.proxima - r.ultima!).toBeGreaterThan(antes);
    }
    expect(r.proxima - r.ultima!).toBeGreaterThan(7 * DIA);
    expect(avaliar("a", r, 1, r.proxima).proxima - r.proxima).toBeLessThan(DIA);
  });
  test("os quatro botões vão do prazo menor ao maior e a prévia é o que acontece", () => {
    const r = avaliar("a", undefined, 3, t0), p = previa("a", r, r.proxima);
    expect(p[1]).toBeLessThan(p[2]); expect(p[2]).toBeLessThanOrEqual(p[3]); expect(p[3]).toBeLessThan(p[4]);
    expect(avaliar("a", r, 2, r.proxima).proxima).toBe(p[2]);
  });
  test("textos", () => {
    expect([60_000, 600_000, 3 * 3_600_000, DIA, 9 * DIA, 61 * DIA, 730 * DIA].map(intervalo)).toEqual(["1 min", "10 min", "3 h", "1 dia", "9 dias", "2 meses", "2 anos"]);
    expect(esconder("O {{ativo}} é")).toBe("O **[…]** é"); expect(revelar("O {{ativo}} é")).toBe("O **ativo** é");
  });
});

describe("domínio e projeção", () => {
  const ds = [{ slug: "x", nome: "X", peso_simulado: 30 }, { slug: "y", nome: "Y", peso_simulado: 20 }];
  const de = (id: string) => id[0];
  const muitos = (n: number, certas: (i: number) => boolean) => Array.from({ length: n }, (_, i) => ({ id: `${i % 5 < 3 ? "x" : "y"}${i}`, em: i, certa: certas(i) }));
  test("vale a resposta mais recente", () => {
    expect(dominioPor([ev("2027-01-01", false, "x1"), ev("2027-01-02", true, "x1")], de).get("x")).toEqual({ respondidas: 1, certas: 1 });
  });
  test("projeção só depois de 100 questões diferentes, com faixa em volta da nota esperada", () => {
    expect(projetar(muitos(99, () => true), ds, de)).toBeNull();
    const p = projetar(muitos(200, (i) => i % 10 < 6), ds, de)!;
    expect(p.de).toBeLessThan(30); expect(p.ate).toBeGreaterThan(30); expect(p.ate - p.de).toBeLessThan(14);
    // Refazer e acertar as mesmas questões não aumenta a projeção.
    const base = muitos(200, (i) => i % 10 < 6);
    expect(projetar([...base, ...base.map((e) => ({ ...e, em: e.em + 1000, certa: true }))], ds, de)).toEqual(p);
  });
  test("sequência não zera antes do fim do dia", () => {
    const s = new Set(["2027-01-01", "2027-01-02"]);
    expect([diasSeguidos(s, "2027-01-02"), diasSeguidos(s, "2027-01-03"), diasSeguidos(s, "2027-01-04")]).toEqual([2, 2, 0]);
  });
  test("estado do tópico", () => {
    expect(estadoSugerido(undefined, false)).toBe("nao_visto"); expect(estadoSugerido(undefined, true)).toBe("estudando");
    expect(estadoSugerido({ respondidas: 5, certas: 3 }, false)).toBe("revisado"); expect(estadoSugerido({ respondidas: 10, certas: 8 }, false)).toBe("dominado");
  });
});

describe("plano de estudos", () => {
  const temas: TemaDoPlano[] = [
    { slug: "a", disciplina: "x", peso: 6, dominio: 0.3 }, { slug: "b", disciplina: "x", peso: 2, dominio: 0.3 },
    { slug: "c", disciplina: "y", peso: 2, dominio: 0.9 }, { slug: "d", disciplina: "z", peso: 1, dominio: 0.5 },
  ];
  const minutos = [240, 60, 60, 0, 60, 60, 120]; // domingo a sábado; quarta sem estudo
  const pedido = { hoje: "2027-01-04", prova: "2027-03-14", minutos, temas, feitos: {} };
  const conta = (dias: ReturnType<typeof montarPlano>) => dias.flatMap((d) => d.blocos).reduce<Record<string, number>>((c, b) => {
    if (b.tipo === "tema") c[b.tema] = (c[b.tema] ?? 0) + b.minutos; return c; }, {});
  test("respeita os minutos de cada dia e termina na véspera", () => {
    const p = montarPlano(pedido);
    expect(p.length).toBe(diasEntre(pedido.hoje, pedido.prova)); expect(p.at(-1)!.dia).toBe("2027-03-13");
    for (const d of p) {
      const livre = minutos[comoData(d.dia).getDay()], soma = d.blocos.reduce((s, b) => s + b.minutos, 0);
      expect(soma).toBeLessThanOrEqual(livre); expect(livre - soma).toBeLessThan(15);
    }
  });
  test("mais tempo para o que pesa mais e o que se sabe menos; todos aparecem", () => {
    const c = conta(montarPlano(pedido));
    expect(c.a).toBeGreaterThan(c.b); expect(c.b).toBeGreaterThan(c.c); expect(c.d).toBeGreaterThan(0);
  });
  test("reta final tem simulado de 50 no dia longo e revisão", () => {
    const reta = montarPlano(pedido).filter((d) => d.retaFinal);
    expect(reta.length).toBe(14);
    const blocos = reta.flatMap((d) => d.blocos);
    expect(blocos.some((b) => b.tipo === "simulado")).toBe(true); expect(blocos.some((b) => b.tipo === "revisao")).toBe(true);
  });
  test("refazer o plano no meio do caminho não encolhe a reta final nem muda os dias de simulado", () => {
    const antes = montarPlano({ ...pedido, reta: 14 }), depois = montarPlano({ ...pedido, reta: 14, hoje: "2027-03-05" });
    const papel = (p: typeof antes) => p.filter((d) => d.dia >= "2027-03-05").map((d) => [d.dia, d.retaFinal, d.blocos[0]?.tipo]);
    expect(papel(depois)).toEqual(papel(antes)); expect(depois.every((d) => d.retaFinal)).toBe(true);
    expect(new Set(depois.map((d) => d.blocos[0]?.tipo))).toEqual(new Set(["simulado", "revisao", undefined]));
  });
  test("dia perdido é redistribuído, sem dia acima do limite", () => {
    const depois = montarPlano({ ...pedido, hoje: "2027-01-11", feitos: { a: 60 } });
    for (const d of depois) expect(d.blocos.reduce((s, b) => s + b.minutos, 0)).toBeLessThanOrEqual(minutos[comoData(d.dia).getDay()]);
    expect(conta(depois).b).toBeGreaterThan(0);
  });
  test("tema já muito estudado cede a vez", () => {
    expect(conta(montarPlano({ ...pedido, feitos: { a: 3000 } })).a ?? 0).toBeLessThan(conta(montarPlano(pedido)).a);
  });
  test("prova hoje ou sem tempo livre", () => {
    expect(montarPlano({ ...pedido, prova: pedido.hoje })).toEqual([]);
    expect(montarPlano({ ...pedido, minutos: [0, 0, 0, 0, 0, 0, 0] }).every((d) => !d.blocos.length)).toBe(true);
  });
  test("datas", () => { expect(somarDias("2027-02-28", 1)).toBe("2027-03-01"); expect(chaveDia(new Date(2027, 0, 5, 23, 59))).toBe("2027-01-05"); });
});

test("adaptativo: mesma semente, sem repetir, e puxa para o tema mais fraco", () => {
  const q = (i: number, tema: string): ResumoQuestao => ({ id: `${tema}${i}`, disciplina: "x", tema, banca: "FGV", ano: 2026, dificuldade: 1, anulada: false, status: "valida", vigencia: "vigente", confianca_classificacao: 1 });
  const banco = ["a", "b", "c"].flatMap((t) => Array.from({ length: 30 }, (_, i) => q(i, t)));
  const pr = { a: 10, b: 1, c: 1 };
  let a = 0;
  for (let k = 0; k < 200; k++) {
    const { ids } = sortearAdaptativo(banco, pr, { semente: `s${k}`, quantidade: 10 });
    expect(new Set(ids).size).toBe(10);
    a += ids.filter((x) => x[0] === "a").length;
  }
  expect(a / 200).toBeGreaterThan(4.5); expect(a / 200).toBeLessThan(9);
  expect(sortearAdaptativo(banco, pr, { semente: "k", quantidade: 10 })).toEqual(sortearAdaptativo([...banco].reverse(), pr, { semente: "k", quantidade: 10 }));
  expect(sortearAdaptativo(banco, pr, { semente: "k", quantidade: 100 }).avisos).toEqual([{ tipo: "insuficiente", pedidas: 100, disponiveis: 90 }]);
});

test("CSV vai e volta igual e aceita outros formatos", () => {
  const l = [{ frente: 'Diz "oi"; e sai', verso: "linha 1\nlinha 2", baralho: "Meu" }, { frente: "#1", verso: "x", baralho: "Custos" }];
  expect(lerCsv(paraCsv(l))).toEqual(l);
  expect(lerCsv("a\tb\nc\td")).toEqual([{ frente: "a", verso: "b", baralho: "Importados" }, { frente: "c", verso: "d", baralho: "Importados" }]);
  expect(lerCsv('\uFEFFa,"b, c"\r\n,vazio\r\n')).toEqual([{ frente: "a", verso: "b, c", baralho: "Importados" }]);
});

describe("calculadora financeira", () => {
  const v = (x: Partial<Record<keyof Valores, string | number>>): Valores => ({
    n: Number(x.n ?? 0), ...Object.fromEntries((["i", "pv", "pmt", "fv"] as const).map((k) => [k, ler(String(x[k] ?? 0))!])),
  }) as Valores;
  const m = (x: bigint | number | null, c = 2) => (typeof x === "bigint" ? mostrar(x, c) : x);
  test("valor futuro, presente, parcela, taxa e prazo", () => {
    expect(m(calcular("fv", v({ n: 2, i: 8, pv: -25000 })))).toBe("29.160,00"); // 2026.2, questão 4
    expect(m(calcular("pv", v({ n: 2, i: 8, fv: 29160 })))).toBe("−25.000,00");
    expect(m(calcular("pmt", v({ n: 12, i: 1, pv: 1000 })))).toBe("−88,85");
    expect(m(calcular("i", v({ n: 2, pv: -25000, fv: 29160 })), 4)).toBe("8,0000");
    expect(calcular("n", v({ i: 8, pv: -25000, fv: 29160 }))).toBe(2);
    expect(m(calcular("pmt", v({ n: 10, i: 0, pv: 1000 })))).toBe("−100,00");
  });
  test("sem solução devolve nulo", () => {
    expect(calcular("i", v({ n: 2, pv: 100, fv: 100 }))).toBeNull(); expect(calcular("fv", v({ n: 1.5, i: 1, pv: 1 }))).toBeNull();
  });
  test("leitura e escrita", () => {
    expect(["1.234,56", "1234,56", "-10", "0,1"].map((t) => mostrar(ler(t)!))).toEqual(["1.234,56", "1.234,56", "−10,00", "0,10"]);
    expect([ler("abc"), ler("1,2,3"), ler("")]).toEqual([null, null, null]);
  });
});

describe("questões parecidas", () => {
  const q = (id: string, tema: string, dificuldade: 1 | 2 | 3 = 2, ano = 2024, extra = {}): ResumoQuestao =>
    ({ id, disciplina: "d", tema, banca: "FGV", ano, dificuldade, anulada: false, status: "valida", vigencia: "vigente", confianca_classificacao: 1, ...extra });
  test("mesmo tema, não vistas primeiro, depois dificuldade e ano; fora do sorteio não entra", () => {
    const banco = [q("e", "a"), q("vista", "a"), q("dificil", "a", 3), q("velha", "a", 2, 2015), q("nova", "a", 2, 2026), q("nula", "a", 2, 2026, { anulada: true }), q("outra", "b")];
    expect(parecidas(banco, ["e"], new Set(["vista"]), 10)).toEqual(["nova", "velha", "dificil", "vista"]);
    expect(parecidas(banco, ["outra"], new Set(), 10)).toEqual([]);
    expect(parecidas(banco, [], new Set(), 10)).toEqual([]);
  });
  test("reveza os temas, sem repetir questão nem devolver outra errada", () => {
    const banco = [q("e1", "a"), q("e2", "a"), q("e3", "b"), q("a1", "a"), q("a2", "a"), q("a3", "a"), q("b1", "b")];
    expect(parecidas(banco, ["e3", "e1", "e2"], new Set(), 3)).toEqual(["b1", "a1", "a2"]);
    expect(parecidas(banco, ["e1", "e2", "e3"], new Set(), 10).sort()).toEqual(["a1", "a2", "a3", "b1"]);
  });
});

test("desafio: conta questões diferentes, de segunda a domingo, só da disciplina", () => {
  // 04/01/2027 é segunda.
  const h = [ev("2027-01-03", true, "c0"), ev("2027-01-04", true, "c1"), ev("2027-01-06", false, "c1"), ev("2027-01-10", false, "c2"), ev("2027-01-10", true, "x"), ev("2027-01-11", true, "c3")];
  const metas = { [chaveDoDesafio("2026-12-28", "custos")]: 10, [chaveDoDesafio("2027-01-04", "custos")]: 2, [chaveDoDesafio("2027-01-04", TODAS)]: 20 };
  expect(andamento(metas, h, (id) => (id[0] === "c" ? "custos" : "etica")).map((d) => [d.semana, d.disciplina, d.feitas, d.meta])).toEqual([
    ["2027-01-04", "custos", 2, 2], ["2027-01-04", TODAS, 3, 20], ["2026-12-28", "custos", 1, 10]]);
});
