/** Usa o banco real, em dados/questoes. */
import { senhaFraca } from "./senha.ts";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "vitest";
import { numero, ordemDasAlternativas, podeEmbaralhar } from "./alternativas.ts";
import { corrigir, type Resposta } from "./correcao.ts";
import { avisosEntre, formatar, iniciar, pausar, restante, retomar } from "./cronometro.ts";
import { comSemente } from "./semente.ts";
import { cotas, disponiveis, sortear, sorteavel, type Pedido } from "./sorteio.ts";
import type { Disciplina, ResumoQuestao } from "./tipos.ts";

const dados = new URL("../../../dados/", import.meta.url);
const ler = (c: string) => JSON.parse(readFileSync(new URL(c, dados), "utf8"));
const disciplinas: Disciplina[] = ler("arvore.json").disciplinas;
const provas = readdirSync(new URL("questoes/", dados)).map((f) => ler(`questoes/${f}`));
const completas = provas.flatMap((p) => p.questoes);
const banco: ResumoQuestao[] = provas.flatMap((p) =>
  p.questoes.map((q: object) => ({ ...q, banca: p.edicao.banca, ano: p.edicao.ano })));
const porId = new Map(banco.map((q) => [q.id, q]));
const contar = (ids: string[]) => ids.reduce<Record<string, number>>((c, id) => {
  const d = porId.get(id)!.disciplina; c[d] = (c[d] ?? 0) + 1; return c;
}, {});

test("1.000 simulados: 50 questões, sem repetir, com os pesos exatos e só questões liberadas", () => {
  const pesos = Object.fromEntries(disciplinas.map((d) => [d.slug, d.peso_simulado]));
  const usadas = new Set<string>();
  for (let i = 0; i < 1000; i++) {
    const { ids, avisos } = sortear(banco, disciplinas, { semente: `s${i}`, quantidade: 50 });
    assert.equal(new Set(ids).size, 50);
    assert.deepEqual(contar(ids), pesos);
    assert.deepEqual(avisos, []);
    ids.forEach((id) => { assert.ok(sorteavel(porId.get(id)!)); usadas.add(id); });
  }
  assert.equal(usadas.size, banco.filter(sorteavel).length, "toda questão liberada precisa poder sair");
});

test("a mesma semente dá a mesma prova, qualquer que seja a ordem do banco", () => {
  const p: Pedido = { semente: "abc", quantidade: 50 };
  assert.deepEqual(sortear(banco, disciplinas, p), sortear([...banco].reverse(), disciplinas, p));
  assert.notDeepEqual(sortear(banco, disciplinas, p).ids, sortear(banco, disciplinas, { ...p, semente: "abd" }).ids);
});

test("não repete os últimos simulados enquanto houver outras; quando faltam, avisa", () => {
  const evitar: string[] = [];
  for (let i = 0; i < 4; i++) {
    const r = sortear(banco, disciplinas, { semente: `e${i}`, quantidade: 50, evitar });
    assert.ok(!r.ids.some((id) => evitar.includes(id)));
    evitar.push(...r.ids);
  }
  const publico = banco.filter((q) => q.disciplina === "setor-publico").map((q) => q.id);
  assert.deepEqual(sortear(banco, disciplinas, { semente: "x", quantidade: 50, evitar: publico }).avisos, [{ tipo: "repetida", quantidade: 3 }]);
});

test("disciplina sem questões é completada por outra de peso próximo, com aviso", () => {
  const semPericia = banco.filter((q) => q.disciplina !== "pericia");
  const { ids, avisos } = sortear(semPericia, disciplinas, { semente: "x", quantidade: 50 });
  assert.equal(new Set(ids).size, 50);
  assert.equal(avisos.length, 1);
  const a = avisos[0];
  assert.ok(a.tipo === "completada" && a.falta === "pericia" && a.quantidade === 2);
  assert.equal(disciplinas.find((d) => d.slug === a.com)!.peso_simulado, 2);
});

test("filtros valem e a falta de questões é avisada", () => {
  const p: Pedido = { semente: "x", quantidade: 10, disciplinas: ["custos"], bancas: ["FGV"], dificuldades: [2, 3] };
  const { ids, avisos } = sortear(banco, disciplinas, p);
  assert.equal(ids.length, 10);
  assert.deepEqual(avisos, []);
  ids.forEach((id) => { const q = porId.get(id)!; assert.ok(q.disciplina === "custos" && q.banca === "FGV" && q.dificuldade >= 2); });
  const ha = disponiveis(banco, p).length;
  const muitas = sortear(banco, disciplinas, { ...p, quantidade: 500 });
  assert.equal(muitas.ids.length, ha);
  assert.deepEqual(muitas.avisos, [{ tipo: "insuficiente", pedidas: 500, disponiveis: ha }]);
  assert.deepEqual(sortear(banco, disciplinas, { ...p, somente: [] }).ids, []);
});

test("simulado rápido: soma certa e toda disciplina aparece na proporção do peso", () => {
  const soma: Record<string, number> = {};
  for (let i = 0; i < 4000; i++) {
    const c = cotas(disciplinas, 5, comSemente(`r${i}`));
    assert.equal([...c.values()].reduce((a, b) => a + b), 5);
    c.forEach((n, d) => { soma[d] = (soma[d] ?? 0) + n; });
  }
  for (const d of disciplinas) assert.ok(Math.abs(soma[d.slug] / 4000 - d.peso_simulado / 10) < 0.03, d.slug);
  for (const n of [5, 10, 20]) assert.equal(new Set(sortear(banco, disciplinas, { semente: "q", quantidade: n }).ids).size, n);
});

test("alternativas: não embaralha valores crescentes nem quando uma cita a outra", () => {
  assert.equal(numero("R$ 1.234,56."), 1234.56);
  assert.equal(numero("(R$ 500,00)"), -500);
  assert.ok(!podeEmbaralhar({ A: "R$ 1.800,00", B: "R$ 3.800,00", C: "R$ 3.920,00", D: "R$ 4.100,00" }));
  assert.ok(podeEmbaralhar({ A: "R$ 9,00", B: "R$ 3,00", C: "R$ 5,00", D: "R$ 4,00" }));
  const t = { A: "Ativo", B: "Passivo", C: "Receita", D: "Despesa" };
  assert.ok(podeEmbaralhar(t));
  assert.ok(!podeEmbaralhar({ ...t, D: "Todas as anteriores" }) && !podeEmbaralhar({ ...t, D: "Alternativas A e B" }));
  assert.ok(podeEmbaralhar(t, "Assinale, entre as alternativas a seguir, a correta. Todas as alternativas trazem contas."));
  assert.ok(!podeEmbaralhar(t, "A alternativa C se refere a"));
  for (const q of completas) {
    const ordem = ordemDasAlternativas("s", q.id, q.alternativas, q.enunciado_md);
    assert.deepEqual([...ordem].sort(), ["A", "B", "C", "D"]);
    assert.deepEqual(ordem, ordemDasAlternativas("s", q.id, q.alternativas, q.enunciado_md));
  }
});

test("nota da prova oficial: anulada dá ponto mesmo em branco e o total continua 50", () => {
  const p = provas.find((x) => x.edicao.id === "2023.2")!;
  const vazia = corrigir(p.questoes, {});
  assert.deepEqual([vazia.nota, vazia.total, vazia.minimo, vazia.aprovado, vazia.saldo], [4, 50, 25, false, -21]);
  const gabarito: Record<string, Resposta> = Object.fromEntries(p.questoes.map((q: any) => [q.id, { letra: q.gabarito }]));
  assert.equal(corrigir(p.questoes, gabarito).nota, 50);
  const validas = p.questoes.filter((q: any) => !q.anulada);
  const com = (n: number) => corrigir(p.questoes, Object.fromEntries(validas.slice(0, n).map((q: any) => [q.id, { letra: q.gabarito, confianca: "chute" }])));
  assert.ok(!com(20).aprovado && com(21).aprovado && com(21).nota === 25 && com(21).acertosPorChute === 21);
  const somas = Object.values(com(21).porDisciplina);
  assert.equal(somas.reduce((s, d) => s + d.acertos, 0), 25);
  assert.equal(somas.reduce((s, d) => s + d.erros, 0), 25);
});

test("cronômetro: sobrevive a recarregar, pausa só no treino e avisa aos 30 e 10 minutos", () => {
  const min = 60_000;
  const real = JSON.parse(JSON.stringify(iniciar(240, 1000, false)));
  assert.equal(restante(real, 1000 + 79 * min), 161 * min);
  assert.equal(pausar(real, 5000), real);
  assert.equal(restante(real, 1000 + 999 * min), 0);
  let treino = pausar(iniciar(60, 0, true), 10 * min);
  assert.equal(restante(treino, 40 * min), 50 * min);
  treino = retomar(treino, 40 * min);
  assert.equal(restante(treino, 45 * min), 45 * min);
  assert.deepEqual(avisosEntre(real, 31 * min, 29 * min), [30]);
  assert.deepEqual(avisosEntre(real, 31 * min, 5 * min), [30, 10]);
  assert.deepEqual(avisosEntre(iniciar(20, 0, true), 20 * min, 9 * min), [10]);
  assert.equal(formatar(2 * 3_600_000 + 41 * min + 8000), "2:41:08");
});

test("senha: recusa repetição, sequência e o próprio e-mail; aceita frase", () => {
  for (const s of ["aaaaaaaaaaaaaaa", "senhasenhasenha", "123456789012345", "abcdefghijklmno", "mnbvcxzlkjhgfdsa", "maria.silva1234", "senha123", "Senha@123", "12345678", "abcd1234", "brasil2026", "1q2w3e4r5t", "asdfghjk"]) assert.equal(senhaFraca(s, "maria.silva@x.com"), true, s);
  for (const s of ["cavalo azul na chuva", "Tr0co-pilha-verde", "senha-de-teste-longa", "ttk39xpq", "gato7lua"]) assert.equal(senhaFraca(s, "maria.silva@x.com"), false, s);
});
