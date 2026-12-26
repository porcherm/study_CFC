import { describe, expect, test } from "vitest";
import { centavos, proporcao, reais } from "./dinheiro.ts";
import { amortizar, balancete, CONTAS, custoVolumeLucro, efeito, fatoAvulso, mediaMovel, mesDeEmpresa, mesmoSaldo, movimentos, peps, saldos, totalDo, type Partida } from "./treino.ts";

const sementes = Array.from({ length: 300 }, (_, i) => `s${i}`);

test("dinheiro: lê, mostra e arredonda sem ponto flutuante", () => {
  expect(["1.234,56", "0,1", "7", "-3,05", "1,234", "x"].map(centavos)).toEqual([123456, 10, 700, -305, null, null]);
  expect([0, 5, 123456789, -305].map(reais)).toEqual(["0,00", "0,05", "1.234.567,89", "−3,05"]);
  expect([proporcao(5, 1, 2), proporcao(100, 1, 3)]).toEqual([3, 33]);
});

describe("lançamentos e razonetes", () => {
  test("todo fato fecha em partidas dobradas e mantém ativo = passivo + PL", () => {
    const textos = new Set<string>();
    for (const s of sementes) for (const f of [fatoAvulso(s), ...mesDeEmpresa(s)]) {
      textos.add(f.texto.replace(/[\d.,]+/g, ""));
      expect(totalDo("D", f.partidas), f.texto).toBe(totalDo("C", f.partidas));
      expect(f.partidas.every((p) => Number.isInteger(p.valor) && p.valor > 0)).toBe(true);
      const e = efeito(f.partidas); expect(e.ativo).toBe(e.passivo + e.pl);
    }
    expect(textos.size).toBe(20);
  });
  test("no mês da empresa nenhuma conta do ativo fica credora", () => {
    for (const s of sementes) for (const [c, v] of saldos(mesDeEmpresa(s).flatMap((f) => f.partidas))) if (CONTAS[c] === "ac") expect(v, c).toBeGreaterThan(0);
  });
  test("confere o saldo de cada conta, mesmo com o valor dividido, e acusa lado trocado", () => {
    const certo: Partida[] = [{ conta: "Estoques", lado: "D", valor: 100 }, { conta: "Fornecedores", lado: "C", valor: 100 }];
    expect(mesmoSaldo([{ conta: "Estoques", lado: "D", valor: 40 }, { conta: "Estoques", lado: "D", valor: 60 }, certo[1]], certo)).toBe(true);
    expect(mesmoSaldo(certo.map((p) => ({ ...p, lado: p.lado === "D" ? "C" : "D" })), certo)).toBe(false);
    expect(mesmoSaldo([certo[0]], certo)).toBe(false);
  });
  test("venda com lucro aumenta ativo e PL pela diferença", () => {
    expect(efeito([{ conta: "Clientes", lado: "D", valor: 900 }, { conta: "Receita de vendas", lado: "C", valor: 900 }, { conta: "Custo das mercadorias vendidas", lado: "D", valor: 500 }, { conta: "Estoques", lado: "C", valor: 500 }]))
      .toEqual({ ativo: 400, passivo: 0, pl: 400 });
  });
});

test("balancete: débitos = créditos, capital positivo e ativo = passivo + PL + lucro", () => {
  for (const s of sementes) {
    const { contas, lucro, total } = balancete(s), do_ = (gs: string[]) => contas.reduce((t, [c, v]) => t + (gs.includes(CONTAS[c]) ? v : 0), 0);
    expect(contas.reduce((t, [, v]) => t + v, 0)).toBe(0);
    expect(contas.find(([c]) => c === "Capital social")![1], s).toBeLessThan(0);
    expect(-do_(["pc", "pnc", "pl"]) + lucro).toBe(total);
    expect(new Set(contas.map(([c]) => c)).size).toBe(contas.length);
  }
});

describe("estoques", () => {
  const ms = [{ tipo: "compra", quantidade: 100, unitario: 1000 }, { tipo: "compra", quantidade: 100, unitario: 1200 }, { tipo: "venda", quantidade: 150 }] as const;
  test("exemplo conferido à mão: 100 a R$ 10 e 100 a R$ 12, venda de 150", () => {
    expect(peps(ms)[2]).toEqual({ custo: 160_000, quantidade: 50, saldo: 60_000, camadas: [[50, 1200]] });
    expect(mediaMovel(ms)[2]).toEqual({ custo: 165_000, quantidade: 50, saldo: 55_000, camadas: [[50, 1100]] });
  });
  test("custo vendido + estoque final = compras, nos dois métodos; com preço subindo, o PEPS custa menos", () => {
    for (const s of sementes) {
      const m = movimentos(s), compras = m.reduce((t, x) => t + x.quantidade * (x.unitario ?? 0), 0), custo = (ls: ReturnType<typeof peps>) => ls.reduce((t, l) => t + l.custo, 0);
      for (const ls of [peps(m), mediaMovel(m)]) { expect(custo(ls) + ls.at(-1)!.saldo).toBe(compras); expect(ls.every((l) => l.quantidade > 0)).toBe(true); }
      expect(custo(peps(m))).toBeLessThan(custo(mediaMovel(m)));
    }
  });
});

test("custo-volume-lucro: exemplo conferido à mão e os casos sem saída", () => {
  // Preço 50, variável 30, fixos 40.000: margem 20 (40%), equilíbrio 2.000 un. e R$ 100.000.
  expect(custoVolumeLucro({ preco: 5000, variavel: 3000, fixos: 4_000_000, volume: 2500 }))
    .toEqual({ unitaria: 2000, total: 5_000_000, lucro: 1_000_000, equilibrio: 2000, receitaDeEquilibrio: 10_000_000, margem: 4000, seguranca: 500 });
  expect(custoVolumeLucro({ preco: 5000, variavel: 2000, fixos: 10_000, volume: 1 })).toMatchObject({ equilibrio: 4, seguranca: null });
  expect(custoVolumeLucro({ preco: 1000, variavel: 1000, fixos: 1, volume: 9 })).toMatchObject({ equilibrio: null, receitaDeEquilibrio: null, margem: 0 });
});

describe("amortização", () => {
  test("SAC conferida à mão: R$ 1.000 em 4 vezes a 10%", () => {
    expect(amortizar("sac", 100_000, "10", 4)!.map((p) => [p.parcela, p.juros, p.saldo])).toEqual([[35_000, 10_000, 75_000], [32_500, 7_500, 50_000], [30_000, 5_000, 25_000], [27_500, 2_500, 0]]);
  });
  test("Price: 1.000 em 12 vezes a 1% dá 88,85", () => {
    const t = amortizar("price", 100_000, "1", 12)!;
    expect(t[0]).toEqual({ parcela: 8885, juros: 1000, amortizacao: 7885, saldo: 92_115 }); expect(new Set(t.map((p) => p.parcela)).size).toBe(1);
  });
  test("o saldo termina em zero no maior prazo e na maior taxa, e taxa zero só divide", () => {
    for (const sis of ["price", "sac"] as const) for (const [taxa, n] of [["20", 360], ["0,87", 360], ["0", 7], ["3", 1]] as const) {
      const t = amortizar(sis, 12_345_678, taxa, n)!;
      expect(t.length).toBe(n); expect(t.at(-1)!.saldo).toBe(0);
      // A soma das amortizações devolve o valor emprestado, a menos do arredondamento de cada linha.
      expect(Math.abs(t.reduce((x, p) => x + p.amortizacao, 0) - 12_345_678)).toBeLessThanOrEqual(n);
    }
    expect(amortizar("price", 70_000, "0", 7)![0].parcela).toBe(10_000);
  });
  test("recusa o que não dá para calcular", () => { for (const [t, n] of [["x", 5], ["-1", 5], ["21", 5], ["1", 0], ["1", 361], ["1", 1.5]] as const) expect(amortizar("sac", 1000, t, n)).toBeNull(); });
});
