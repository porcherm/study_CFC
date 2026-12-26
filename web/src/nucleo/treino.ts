/** Exercícios e cálculos do treino prático. Todo valor está em centavos. */
import { proporcao, reais } from "./dinheiro.ts";
import { calcular, ler } from "./financeira.ts";
import { comSemente, embaralhar } from "./semente.ts";

export type Grupo = "ac" | "anc" | "pc" | "pnc" | "pl" | "dre";
export const GRUPOS: [Grupo, string][] = [
  ["ac", "Ativo circulante"], ["anc", "Ativo não circulante"], ["pc", "Passivo circulante"], ["pnc", "Passivo não circulante"], ["pl", "Patrimônio líquido"], ["dre", "Resultado (DRE)"],
];
export const CONTAS = {
  "Adiantamento a fornecedores": "ac", "Adiantamento de clientes": "pc", "Bancos": "ac", "Caixa": "ac", "Capital social": "pl", "Clientes": "ac",
  "Contas a pagar": "pc", "Custo das mercadorias vendidas": "dre", "Depreciação acumulada": "anc", "Despesa de aluguel": "dre", "Despesa de depreciação": "dre",
  "Despesa de energia": "dre", "Despesa de salários": "dre", "Despesa de seguros": "dre", "Despesas financeiras": "dre", "Dividendos a pagar": "pc",
  "Empréstimos de curto prazo": "pc", "Estoques": "ac", "Financiamentos de longo prazo": "pnc", "Fornecedores": "pc", "Máquinas e equipamentos": "anc",
  "Receita de vendas": "dre", "Receitas financeiras": "dre", "Reservas de lucros": "pl", "Salários a pagar": "pc", "Seguros a apropriar": "ac", "Veículos": "anc",
} as const satisfies Record<string, Grupo>;
export type Conta = keyof typeof CONTAS;
export type Partida = { conta: Conta; lado: "D" | "C"; valor: number };
export interface Fato { texto: string; partidas: Partida[] }

const D = (conta: Conta, valor: number): Partida => ({ conta, lado: "D", valor });
const C = (conta: Conta, valor: number): Partida => ({ conta, lado: "C", valor });
const r$ = (v: number) => `R$\u00a0${reais(v)}`;

/** Cada fato recebe um valor-base, múltiplo de R$ 1.000,00. */
const FATOS = {
  capital: (v) => ({ texto: `Os sócios integralizam ${r$(v)} de capital, em dinheiro.`, partidas: [D("Caixa", v), C("Capital social", v)] }),
  compraPrazo: (v) => ({ texto: `Compra de mercadorias para revenda, a prazo, por ${r$(v)}.`, partidas: [D("Estoques", v), C("Fornecedores", v)] }),
  compraMista: (v) => ({ texto: `Compra de mercadorias por ${r$(v)}: metade paga em dinheiro e metade a prazo.`, partidas: [D("Estoques", v), C("Caixa", v / 2), C("Fornecedores", v / 2)] }),
  vendaVista: (v) => ({ texto: `Venda de mercadorias por ${r$(v)}, recebida em dinheiro. As mercadorias custaram ${r$(v / 2)}.`, partidas: [D("Caixa", v), C("Receita de vendas", v), D("Custo das mercadorias vendidas", v / 2), C("Estoques", v / 2)] }),
  vendaPrazo: (v) => ({ texto: `Venda de mercadorias a prazo por ${r$(v)}. As mercadorias custaram ${r$(v / 2)}.`, partidas: [D("Clientes", v), C("Receita de vendas", v), D("Custo das mercadorias vendidas", v / 2), C("Estoques", v / 2)] }),
  recebeJuros: (v) => ({ texto: `Recebimento, no banco, de duplicata de cliente de ${r$(v)}, com mais ${r$(v / 20)} de juros por atraso.`, partidas: [D("Bancos", v + v / 20), C("Clientes", v), C("Receitas financeiras", v / 20)] }),
  pagaDesconto: (v) => ({ texto: `Pagamento, pelo banco, de duplicata de fornecedor de ${r$(v)}, com ${r$(v / 20)} de desconto por antecipação.`, partidas: [D("Fornecedores", v), C("Bancos", v - v / 20), C("Receitas financeiras", v / 20)] }),
  emprestimo: (v) => ({ texto: `Empréstimo de ${r$(v)}, a pagar em 6 meses, creditado no banco.`, partidas: [D("Bancos", v), C("Empréstimos de curto prazo", v)] }),
  veiculo: (v) => ({ texto: `Compra de veículo por ${r$(v)}: 20% de entrada pelo banco e o resto financiado, com vencimento após 12 meses do balanço.`, partidas: [D("Veículos", v), C("Bancos", v / 5), C("Financiamentos de longo prazo", v - v / 5)] }),
  folha: (v) => ({ texto: `Reconhecimento dos salários do mês, de ${r$(v)}, que serão pagos no mês seguinte.`, partidas: [D("Despesa de salários", v), C("Salários a pagar", v)] }),
  pagaFolha: (v) => ({ texto: `Pagamento, pelo banco, dos salários do mês anterior, de ${r$(v)}, já reconhecidos.`, partidas: [D("Salários a pagar", v), C("Bancos", v)] }),
  seguro: (v) => ({ texto: `Pagamento, pelo banco, de ${r$(v)} por um seguro que cobre os próximos 12 meses.`, partidas: [D("Seguros a apropriar", v), C("Bancos", v)] }),
  apropria: (v) => ({ texto: `Apropriação de ${r$(v)} do seguro pago antes, referente ao mês que passou.`, partidas: [D("Despesa de seguros", v), C("Seguros a apropriar", v)] }),
  deprecia: (v) => ({ texto: `Depreciação do veículo da área administrativa, de ${r$(v)}.`, partidas: [D("Despesa de depreciação", v), C("Depreciação acumulada", v)] }),
  adiantaCliente: (v) => ({ texto: `Cliente adianta ${r$(v)}, em dinheiro, por mercadoria que será entregue depois.`, partidas: [D("Caixa", v), C("Adiantamento de clientes", v)] }),
  entrega: (v) => ({ texto: `Entrega de mercadoria vendida por ${r$(v)}, valor todo recebido antes como adiantamento. Ela custou ${r$(v / 2)}.`, partidas: [D("Adiantamento de clientes", v), C("Receita de vendas", v), D("Custo das mercadorias vendidas", v / 2), C("Estoques", v / 2)] }),
  adiantaFornecedor: (v) => ({ texto: `Adiantamento de ${r$(v)} a fornecedor, pelo banco, por mercadoria que ainda não chegou.`, partidas: [D("Adiantamento a fornecedores", v), C("Bancos", v)] }),
  energia: (v) => ({ texto: `Conta de energia do mês, de ${r$(v)}, que será paga no mês seguinte.`, partidas: [D("Despesa de energia", v), C("Contas a pagar", v)] }),
  aluguel: (v) => ({ texto: `Pagamento, em dinheiro, do aluguel do mês, de ${r$(v)}.`, partidas: [D("Despesa de aluguel", v), C("Caixa", v)] }),
  dividendos: (v) => ({ texto: `Aprovação de ${r$(v)} de dividendos, com reservas de lucros, para pagar no mês seguinte.`, partidas: [D("Reservas de lucros", v), C("Dividendos a pagar", v)] }),
} satisfies Record<string, (v: number) => Fato>;
const MIL = 100_000;

export function fatoAvulso(semente: string): Fato {
  const s = comSemente(semente), nomes = Object.keys(FATOS) as (keyof typeof FATOS)[];
  return FATOS[nomes[Math.floor(s() * nomes.length)]]((1 + Math.floor(s() * 60)) * MIL);
}
/** Primeiro mês de uma empresa: três fatos fixos, para as contas terem saldo, e dois sorteados. */
export function mesDeEmpresa(semente: string): Fato[] {
  const s = comSemente(semente), mil = (de: number, ate: number) => (de + Math.floor(s() * (ate - de + 1))) * MIL, compra = mil(20, 40);
  const outros = embaralhar([FATOS.emprestimo, FATOS.folha, FATOS.adiantaCliente, FATOS.energia, FATOS.aluguel], s).slice(0, 2);
  return [FATOS.capital(mil(50, 90)), FATOS.compraPrazo(compra), FATOS.vendaVista(mil(10, compra / MIL)), ...outros.map((f) => f(mil(1, 9)))];
}

/** Saldo de cada conta: positivo é devedor e negativo é credor. Conta zerada não aparece. */
export function saldos(partidas: readonly Partida[]): Map<Conta, number> {
  const m = new Map<Conta, number>();
  for (const p of partidas) m.set(p.conta, (m.get(p.conta) ?? 0) + (p.lado === "D" ? p.valor : -p.valor));
  for (const [c, v] of m) if (!v) m.delete(c);
  return m;
}
export const mesmoSaldo = (a: readonly Partida[], b: readonly Partida[]) => {
  const x = saldos(a), y = saldos(b);
  return x.size === y.size && [...x].every(([c, v]) => y.get(c) === v);
};
export const totalDo = (lado: "D" | "C", ps: readonly Partida[]) => ps.reduce((s, p) => s + (p.lado === lado ? p.valor : 0), 0);
/** Quanto mudam ativo, passivo e patrimônio líquido. Receita e despesa mexem no PL. */
export function efeito(ps: readonly Partida[]) {
  const e = { ativo: 0, passivo: 0, pl: 0 };
  for (const [c, v] of saldos(ps)) {
    const g = CONTAS[c];
    if (g === "ac" || g === "anc") e.ativo += v; else if (g === "pc" || g === "pnc") e.passivo -= v; else e.pl -= v;
  }
  return e;
}

export interface Balancete { contas: [Conta, number][]; lucro: number; total: number }
/** Balancete que fecha: o capital social é o que falta para débitos e créditos ficarem iguais. */
export function balancete(semente: string): Balancete {
  const s = comSemente(semente), v = (de: number, ate: number) => (de * 10 + Math.floor(s() * (ate - de) * 10)) * (MIL / 10);
  const opcionais: [Conta, number][] = embaralhar<[Conta, number]>([
    ["Seguros a apropriar", v(1, 6)], ["Adiantamento a fornecedores", v(1, 9)], ["Adiantamento de clientes", -v(1, 9)], ["Dividendos a pagar", -v(1, 6)],
    ["Despesa de energia", v(1, 5)], ["Despesas financeiras", v(1, 5)], ["Receitas financeiras", -v(1, 5)], ["Reservas de lucros", -v(5, 20)],
  ], s).slice(0, 4);
  const contas: [Conta, number][] = [
    ["Bancos", v(60, 100)], ["Clientes", v(60, 100)], ["Estoques", v(60, 100)], ["Veículos", v(100, 160)], ["Depreciação acumulada", -v(5, 30)],
    ["Fornecedores", -v(10, 40)], ["Salários a pagar", -v(5, 15)], ["Financiamentos de longo prazo", -v(20, 50)],
    ["Receita de vendas", -v(120, 170)], ["Custo das mercadorias vendidas", v(60, 110)], ["Despesa de salários", v(10, 40)], ...opcionais,
  ];
  contas.push(["Capital social", -contas.reduce((t, [, x]) => t + x, 0)]);
  const soma = (gs: Grupo[]) => contas.reduce((t, [c, x]) => t + (gs.includes(CONTAS[c]) ? x : 0), 0);
  return { contas: embaralhar(contas, s), lucro: -soma(["dre"]), total: soma(["ac", "anc"]) };
}

export interface Movimento { tipo: "compra" | "venda"; quantidade: number; /** Só na compra. */ unitario?: number }
export interface LinhaEstoque { custo: number; quantidade: number; saldo: number; camadas: [quantidade: number, unitario: number][] }
export function peps(ms: readonly Movimento[]): LinhaEstoque[] {
  let camadas: [number, number][] = [];
  return ms.map((m) => {
    let custo = 0;
    if (m.tipo === "compra") camadas = [...camadas, [m.quantidade, m.unitario!]];
    else for (let falta = m.quantidade; falta > 0;) {
      const [q, u] = camadas[0], sai = Math.min(q, falta);
      custo += sai * u; falta -= sai;
      camadas = q === sai ? camadas.slice(1) : [[q - sai, u], ...camadas.slice(1)];
    }
    return { custo, camadas, quantidade: camadas.reduce((t, [q]) => t + q, 0), saldo: camadas.reduce((t, [q, u]) => t + q * u, 0) };
  });
}
export function mediaMovel(ms: readonly Movimento[]): LinhaEstoque[] {
  let quantidade = 0, saldo = 0;
  return ms.map((m) => {
    let custo = 0;
    if (m.tipo === "compra") { quantidade += m.quantidade; saldo += m.quantidade * m.unitario!; }
    else { custo = proporcao(saldo, m.quantidade, quantidade); quantidade -= m.quantidade; saldo -= custo; }
    return { custo, quantidade, saldo, camadas: quantidade ? [[quantidade, proporcao(saldo, 1, quantidade)]] : [] };
  });
}
/** Duas compras, venda, compra e venda. Só serve sorteio em que o custo médio dá centavos exatos, para não haver dúvida de arredondamento. */
export function movimentos(semente: string): Movimento[] {
  const s = comSemente(semente), dez = (de: number, ate: number) => (de + Math.floor(s() * (ate - de + 1))) * 10;
  for (;;) {
    const [a, b, c] = [dez(5, 20), dez(5, 20), dez(5, 20)], v1 = dez(5, (a + b) / 10 - 1), v2 = dez(5, (a + b - v1 + c) / 10 - 1);
    const u = 1000 + dez(0, 100), ms: Movimento[] = [
      { tipo: "compra", quantidade: a, unitario: u }, { tipo: "compra", quantidade: b, unitario: u + dez(5, 30) }, { tipo: "venda", quantidade: v1 },
      { tipo: "compra", quantidade: c, unitario: u + dez(30, 60) }, { tipo: "venda", quantidade: v2 },
    ];
    const m = mediaMovel(ms);
    if (v2 > 0 && [1, 3].every((i) => m[i].saldo % m[i].quantidade === 0)) return ms;
  }
}

export interface CVL { preco: number; variavel: number; fixos: number; volume: number }
export function custoVolumeLucro({ preco, variavel, fixos, volume }: CVL) {
  const unitaria = preco - variavel, total = unitaria * volume, lucro = total - fixos;
  // Sem margem positiva, vender mais nunca paga os custos fixos.
  const equilibrio = unitaria > 0 ? (fixos - (fixos % unitaria)) / unitaria + (fixos % unitaria ? 1 : 0) : null;
  return {
    unitaria, total, lucro, equilibrio, receitaDeEquilibrio: unitaria > 0 ? proporcao(fixos, preco, unitaria) : null,
    /** Em centésimos de %: 2.550 é 25,50%. */
    margem: unitaria >= 0 ? proporcao(unitaria, 10_000, preco) : -proporcao(-unitaria, 10_000, preco),
    seguranca: equilibrio === null || equilibrio > volume ? null : volume - equilibrio,
  };
}

export interface Prestacao { parcela: number; juros: number; amortizacao: number; saldo: number }
export const LIMITES = { meses: 360, taxa: 20 };
/** O saldo fica exato e só o que aparece é arredondado para centavos, como nas tabelas de prova. */
export function amortizar(sistema: "price" | "sac", valor: number, taxa: string, n: number): Prestacao[] | null {
  const UM = 10n ** 30n, casa = 10n ** 28n, i = ler(taxa);
  if (i === null || i < 0n || i > BigInt(LIMITES.taxa) * UM || !Number.isInteger(n) || n < 1 || n > LIMITES.meses || valor < 1) return null;
  const arredonda = (v: bigint) => Number((v + casa / 2n) / casa);
  let saldo = BigInt(valor) * casa;
  const pmt = calcular("pmt", { n, i, pv: -saldo, pmt: 0n, fv: 0n }) as bigint, cota = saldo / BigInt(n);
  return Array.from({ length: n }, (_, k) => {
    const juros = (saldo * i) / (100n * UM), parcela = sistema === "price" ? arredonda(pmt) : arredonda(cota) + arredonda(juros);
    // A última amortização é, por definição, o que resta.
    saldo = k === n - 1 ? 0n : saldo - (sistema === "price" ? pmt - juros : cota);
    return { parcela, juros: arredonda(juros), amortizacao: parcela - arredonda(juros), saldo: arredonda(saldo) };
  });
}
