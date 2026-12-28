import { cpSync, mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { beforeEach, expect, test } from "vitest";
// @ts-expect-error script sem tipos
import { criarAdmin, permitido, protegerAdmin } from "../../scripts/admin.mjs";
// @ts-expect-error script sem tipos
import { aplicarRevisoes } from "../../scripts/revisoes.mjs";

test("a administração exige o operador local e falha fechada sem configuração", () => {
  const senha = crypto.randomUUID();
  function acesso(config: string | undefined, usuario?: string) {
    let status = 0;
    const headers = { host: "localhost", authorization: usuario && "Basic " + Buffer.from(usuario + ":" + senha).toString("base64") };
    const res = { setHeader() {}, writeHead(n: number) { status = n; return this; }, end() {} };
    protegerAdmin(config)({ method: "GET", socket: { remoteAddress: "127.0.0.1" }, headers }, res, () => { status = 200; });
    return status;
  }
  expect(acesso(undefined)).toBe(503);
  expect(acesso(senha)).toBe(401);
  expect(acesso(senha, "outro")).toBe(401);
  expect(acesso(senha, "admin")).toBe(200);
});

const origem = new URL("../../../dados/", import.meta.url);
let pasta: URL, admin: any;
const ler = (c: string) => JSON.parse(readFileSync(new URL(c, pasta), "utf8"));
beforeEach(() => {
  const d = mkdtempSync(join(tmpdir(), "admin-"));
  pasta = pathToFileURL(`${d}/`);
  mkdirSync(join(d, "questoes")); mkdirSync(join(d, "estudo"));
  for (const c of ["questoes/2024.2.json", "arvore.json", "calendario.json", "fontes.json", "revisoes.json", "relatos.json", "estudo/comentarios"]) cpSync(new URL(c, origem), new URL(c, pasta), { recursive: true });
  admin = criarAdmin(pasta, () => "2027-01-02T10:00:00.000Z");
});

test("revisar: guarda o histórico, exige motivo e não mexe no arquivo da prova", () => {
  const antes = readFileSync(new URL("questoes/2024.2.json", pasta), "utf8");
  expect(() => admin.revisar("2024.2-38", { gabarito: "A" })).toThrow("Escreva o texto");
  admin.revisar("2024.2-38", { gabarito: "A", motivo: "Retificação" });
  admin.revisar("2024.2-38", { gabarito: "ANULADA", motivo: "Anulada depois" });
  const { q, revisoes } = admin.questao("2024.2-38");
  expect([q.anulada, q.gabarito]).toEqual([true, null]);
  expect(revisoes.slice(-2).map((r: any) => [r.de, r.para])).toEqual([["B", "A"], ["A", "ANULADA"]]);
  expect(readFileSync(new URL("questoes/2024.2.json", pasta), "utf8")).toBe(antes);
  for (const ruim of [{ gabarito: "E" }, { tema: "nao-existe" }, { id: "x" }, { constructor: 1 }, { vigencia: "revisar", vigencia_motivo: null }]) expect(() => admin.revisar("2024.2-01", { ...ruim, motivo: "x" })).toThrow();
});

test("trocar o tema troca a disciplina, e revisão sobre valor que mudou perde o efeito", () => {
  const q = admin.revisar("2024.2-01", { tema: "estoques", confianca_classificacao: 1, motivo: "Teste" });
  expect([q.tema, q.disciplina]).toEqual(["estoques", "contabilidade-geral"]);
  const bruta = ler("questoes/2024.2.json").questoes[0], ignoradas: any[] = [];
  expect(aplicarRevisoes({ ...bruta, tema: "dre" }, ler("revisoes.json"), {}, ignoradas).tema).toBe("dre");
  expect(ignoradas.map((r) => r.campo)).toContain("tema");
});

test("comentário: valida, grava no lugar e publica quando a resposta bate", () => {
  const id = "2024.2-38", bloco = admin.questao(id).comentario;
  expect(() => admin.comentar(id, { bloco: "Resposta: B\nCerta: x" })).toThrow("faltam");
  expect(admin.comentar(id, { bloco, revisado: false })).toEqual({ publicado: true });
  expect(readFileSync(new URL("estudo/comentarios/2024.2.md", pasta), "utf8")).toBe(readFileSync(new URL("estudo/comentarios/2024.2.md", origem), "utf8").replaceAll("\r", ""));
  expect(admin.comentar(id, { bloco: "Resposta: A\nCerta: x\nB: b\nC: c\nD: d" })).toEqual({ publicado: false });
  expect(admin.estado().questoes.find((q: any) => q.id === id).comentario).toBe("diverge");
  expect(admin.comentar(id, { bloco: "Resposta: B\nCerta: x\nA: a\nC: c\nD: d", revisado: true })).toEqual({ publicado: true });
  expect(admin.questao(id).comentario).toContain("Revisado: 2027-01-02");
});

test("pesos, datas, edição e relatos: aceitam o certo e recusam o errado", () => {
  const pesos = Object.fromEntries(admin.estado().pesos.map((p: any) => [p.slug, p.peso])), arvore = readFileSync(new URL("arvore.json", pasta), "utf8");
  admin.pesos(pesos);
  expect(readFileSync(new URL("arvore.json", pasta), "utf8")).toBe(arvore);
  expect(() => admin.pesos({ ...pesos, custos: 49 })).toThrow("50");
  const datas = ler("calendario.json");
  admin.calendario({ datas });
  expect(ler("calendario.json")).toEqual(datas);
  expect(() => admin.calendario({ datas: [{ ...datas[0], inscricao_fim: "2027-02-31" }] })).toThrow();
  expect(() => admin.calendario({ datas: [{ ...datas[0], fonte_url: "javascript:alert(1)" }] })).toThrow("fonte");
  admin.edicao({ id: "2027.1", data_prova: "2027-03-14", pagina: "https://conhecimento.fgv.br/exames/cfc/2027.1" });
  expect(ler("fontes.json").edicoes[0].id).toBe("2027.1");
  expect(() => admin.edicao({ id: "2027.1", data_prova: "2027-03-14", pagina: "https://x.br" })).toThrow("já está");
  expect(() => admin.relatar({ questao: "../../x", texto: "oi" })).toThrow("não encontrada");
  admin.relatar({ questao: "2024.2-01", texto: "Falta uma palavra" });
  admin.responder({ id: 1, resposta: "Corrigido" });
  expect(ler("relatos.json")[0]).toMatchObject({ status: "respondido", resposta: "Corrigido" });
});

test("só atende este computador e a própria página", () => {
  const p = (o: object) => permitido({ method: "POST", socket: { remoteAddress: "127.0.0.1" }, headers: { host: "localhost:5173", origin: "http://localhost:5173", "content-type": "application/json" }, ...o });
  const h = { host: "localhost:5173", "content-type": "application/json" };
  expect(p({})).toBe(true);
  expect(p({ socket: { remoteAddress: "192.168.0.9" } })).toBe(false);
  expect(p({ headers: { ...h, origin: "https://outro.site" } })).toBe(false);
  expect(p({ headers: { ...h, host: "atacante.com" } })).toBe(false);
  expect(p({ headers: { ...h, "content-type": "text/plain" } })).toBe(false);
});
