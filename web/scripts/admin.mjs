/** Área de administração: lê e grava `dados/`. Só existe em `npm run dev` e só atende este computador; o site publicado não a leva. */
import { timingSafeEqual } from "node:crypto";
import { execFile, spawn } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { comentar, lerBloco, lerComentarios } from "./aulas.mjs";
import { aplicarRevisoes, campoDe, disciplinasDosTemas, mudarCampo } from "./revisoes.mjs";

export class Recusa extends Error {}
const exigir = (certo, aviso) => { if (!certo) throw new Recusa(aviso); };
const DIA = /^\d{4}-\d\d-\d\d$/, EDICAO = /^20\d\d\.[1-9](-[A-Z]{2})?$/, ID = /^(20\d\d\.[1-9](?:-[A-Z]{2})?)-(\d\d)$/;
const eDia = (d) => typeof d === "string" && DIA.test(d) && new Date(`${d}T12:00:00Z`).toISOString().startsWith(d);
const eLink = (u) => { try { return new URL(u).protocol === "https:"; } catch { return false; } };
const texto = (t, max = 4000) => { exigir(typeof t === "string" && t.trim() && t.length <= max, "Escreva o texto."); return t.trim(); };

export function criarAdmin(dados, agora = () => new Date().toISOString()) {
  const em = (c) => new URL(c, dados), ler = (c) => JSON.parse(readFileSync(em(c), "utf8")), escrever = (c, t) => writeFileSync(em(c), t);
  const gravar = (c, v) => escrever(c, `${JSON.stringify(v, null, 1)}\n`);
  const temas = () => disciplinasDosTemas(ler("arvore.json"));
  const provaDe = (id) => { const m = ID.exec(id); exigir(m && existsSync(em(`questoes/${m[1]}.json`)), "Questão não encontrada."); return m[1]; };
  function questao(id) {
    const bruta = ler(`questoes/${provaDe(id)}.json`).questoes.find((q) => q.id === id);
    exigir(bruta, "Questão não encontrada.");
    const revisoes = ler("revisoes.json").filter((r) => r.questao === id);
    return { q: aplicarRevisoes(bruta, revisoes, temas()), revisoes };
  }
  const arquivoDe = (id) => `estudo/comentarios/${provaDe(id)}.md`;
  const partes = (c) => (existsSync(em(c)) ? readFileSync(em(c), "utf8").replace(/\r/g, "").split(/^(?=## )/m).filter((p) => p.trim()) : []);
  const blocoDe = (id) => partes(arquivoDe(id)).find((p) => p.startsWith(`## ${id}\n`))?.split("\n").slice(1).join("\n").trim() ?? "";

  return {
    estado() {
      const revisoes = ler("revisoes.json"), comentarios = lerComentarios(em("estudo/comentarios/")), dono = temas(), arvore = ler("arvore.json"), ignoradas = [];
      const questoes = readdirSync(em("questoes/")).filter((f) => f.endsWith(".json")).flatMap((f) => ler(`questoes/${f}`).questoes).map((bruta) => {
        const q = aplicarRevisoes(bruta, revisoes, dono, ignoradas), extra = comentar(q, comentarios);
        return {
          id: q.id, tema: q.tema, status: q.status, vigencia: q.vigencia, incerta: q.confianca_classificacao < 0.8,
          comentario: extra.revisar_comentario ? "diverge" : !extra.comentario ? null : extra.comentario.revisado ? "revisado" : "sem_revisao",
        };
      });
      return {
        questoes, ignoradas, relatos: ler("relatos.json"), calendario: ler("calendario.json"), edicoes: ler("fontes.json").edicoes.map((e) => e.id),
        pesos: arvore.disciplinas.map(({ slug, nome, peso_simulado }) => ({ slug, nome, peso: peso_simulado })),
        temas: arvore.disciplinas.flatMap((d) => d.temas.flatMap((t) => (t.subtemas ?? [t]).map((f) => ({ slug: f.slug, nome: f.nome, disciplina: d.nome })))),
      };
    },
    questao: (id) => ({ ...questao(id), comentario: blocoDe(id) }),
    revisar(id, { motivo, ...novo }) {
      let { q } = questao(id);
      const dono = temas(), validos = {
        tema: (v) => v in dono, dificuldade: (v) => [1, 2, 3].includes(v), vigencia: (v) => ["vigente", "revisar", "desatualizada"].includes(v),
        vigencia_motivo: (v) => v === null || (typeof v === "string" && v.length <= 1000), gabarito: (v) => ["A", "B", "C", "D", "ANULADA"].includes(v), confianca_classificacao: (v) => v === 1,
      };
      for (const [c, v] of Object.entries(novo)) exigir(Object.hasOwn(validos, c) && validos[c](v), `Valor inválido em ${c}.`);
      const final = { vigencia: q.vigencia, vigencia_motivo: q.vigencia_motivo, ...novo };
      exigir(final.vigencia === "vigente" || final.vigencia_motivo, "Diga por que a questão pode estar desatualizada.");
      const mudancas = Object.entries(novo).filter(([c, v]) => campoDe(q, c) !== v);
      exigir(mudancas.length, "Nada mudou.");
      const porque = texto(motivo, 1000), novas = mudancas.map(([campo, para]) => ({ questao: id, campo, de: campoDe(q, campo), para, motivo: porque, em: agora() }));
      gravar("revisoes.json", [...ler("revisoes.json"), ...novas]);
      for (const r of novas) q = mudarCampo(q, r.campo, r.para, dono);
      return q;
    },
    comentar(id, { bloco, revisado }) {
      const { q } = questao(id), limpo = texto(bloco, 20000).replace(/\r/g, "").split("\n").filter((l) => l.trim() && !l.startsWith("Revisado: ")).join("\n");
      exigir(!q.anulada, "Questão anulada não tem comentário.");
      const novo = `## ${id}\n${limpo}${revisado ? `\nRevisado: ${agora().slice(0, 10)}` : ""}\n`;
      let lido;
      try { lido = lerBloco(novo.slice(3)).comentario; } catch (e) { throw new Recusa(e.message); }
      const c = arquivoDe(id), outras = partes(c).filter((p) => !p.startsWith(`## ${id}\n`));
      escrever(c, `${[...outras, novo].map((p) => p.trim()).sort((a, b) => a.slice(3, 20).split("\n")[0].localeCompare(b.slice(3, 20).split("\n")[0])).join("\n\n")}\n`);
      return { publicado: lido.resposta === q.gabarito };
    },
    pesos(novos) {
      const arvore = ler("arvore.json"), slugs = arvore.disciplinas.map((d) => d.slug);
      exigir(Object.keys(novos).sort().join() === [...slugs].sort().join() && Object.values(novos).every((n) => Number.isInteger(n) && n >= 0), "Use números inteiros em todas as disciplinas.");
      const soma = Object.values(novos).reduce((a, b) => a + b, 0);
      exigir(soma === 50, `A soma precisa ser 50. Está em ${soma}.`);
      for (const d of arvore.disciplinas) d.peso_simulado = novos[d.slug];
      gravar("arvore.json", arvore);
    },
    calendario({ datas }) {
      exigir(Array.isArray(datas) && datas.length, "Informe ao menos uma data.");
      const limpas = datas.map((d) => {
        const { edicao, data_prova, status_data, fonte_url } = d, inscricao_inicio = d.inscricao_inicio || null, inscricao_fim = d.inscricao_fim || null;
        exigir(EDICAO.test(edicao) && eDia(data_prova) && [inscricao_inicio, inscricao_fim].every((x) => x === null || eDia(x)), `Confira a edição e as datas de ${edicao || "cada linha"}.`);
        exigir((inscricao_inicio ?? "") <= (inscricao_fim ?? "9") && (inscricao_fim ?? "") < data_prova, `Em ${edicao}, a inscrição precisa terminar antes da prova.`);
        exigir(["prevista", "confirmada"].includes(status_data) && eLink(fonte_url), `Em ${edicao}, informe a fonte oficial (https).`);
        return { edicao, data_prova, inscricao_inicio, inscricao_fim, status_data, fonte_url };
      }).sort((a, b) => a.data_prova.localeCompare(b.data_prova));
      gravar("calendario.json", limpas);
    },
    edicao({ id, data_prova, pagina, prova, gabarito }) {
      const bruto = readFileSync(em("fontes.json"), "utf8");
      exigir(EDICAO.test(id) && eDia(data_prova) && Number(id.slice(0, 4)) >= 2027, "Informe a edição, como 2027.1, e a data da prova.");
      exigir(!JSON.parse(bruto).edicoes.some((e) => e.id === id), "Essa edição já está na lista.");
      exigir(eLink(pagina) && [prova, gabarito].every((u) => !u || eLink(u)), "Os endereços precisam começar com https.");
      const linha = JSON.stringify({ id, data_prova, banca: "FGV", pagina, ...(prova && { prova }), ...(gabarito && { gabarito }) });
      escrever("fontes.json", bruto.replace(/("edicoes": \[\r?\n)/, `$1    ${linha.replaceAll("$", "$$$$")},\n`));
    },
    relatar({ questao: id, texto: t }) {
      questao(id);
      const relatos = ler("relatos.json");
      gravar("relatos.json", [...relatos, { id: 1 + Math.max(0, ...relatos.map((r) => r.id)), questao: id, texto: texto(t, 2000), em: agora(), status: "aberto", resposta: null }]);
    },
    responder({ id, resposta }) {
      const relatos = ler("relatos.json"), r = relatos.find((x) => x.id === id);
      exigir(r, "Relato não encontrado.");
      Object.assign(r, { status: "respondido", resposta: texto(resposta, 2000), respondido_em: agora() });
      gravar("relatos.json", relatos);
    },
  };
}

const raiz = new URL("../../", import.meta.url), DONO = ["127.0.0.1", "::1", "::ffff:127.0.0.1"];
/** Recusa outro aparelho da rede e página de outro site aberta no mesmo navegador. */
export function permitido(req) {
  const host = req.headers.host ?? "", origem = req.headers.origin;
  return DONO.includes(req.socket.remoteAddress) && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) && (!origem || origem === `http://${host}`)
    && (req.method === "GET" || (req.method === "POST" && req.headers["content-type"] === "application/json"));
}
async function corpo(req) {
  let t = "";
  for await (const p of req) { t += p; exigir(t.length < 100_000, "Texto grande demais."); }
  try { const v = JSON.parse(t); exigir(v && typeof v === "object" && !Array.isArray(v), "Pedido inválido."); return v; } catch (e) { throw e instanceof Recusa ? e : new Recusa("Pedido inválido."); }
}

let ocupado = false;
function importar({ acao, edicao }, res, dados) {
  exigir(JSON.parse(readFileSync(new URL("fontes.json", dados), "utf8")).edicoes.some((e) => e.id === edicao), "Edição desconhecida.");
  exigir(["importar", "gabarito"].includes(acao), "Ação desconhecida.");
  exigir(!ocupado, "Já há uma importação em andamento.");
  const python = [".venv/Scripts/python.exe", ".venv/bin/python"].map((p) => fileURLToPath(new URL(p, raiz))).find(existsSync);
  exigir(python, "Prepare o Python primeiro, como está no README.");
  ocupado = true;
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  const passos = acao === "gabarito" ? ["gabarito"] : ["baixar", "montar"];
  const seguir = () => {
    const passo = passos.shift();
    if (!passo) { ocupado = false; return res.end("\nTerminou. Agora atualize o site."); }
    const p = spawn(python, ["pipeline/importar.py", passo, "--edicao", edicao], { cwd: fileURLToPath(raiz), env: { ...process.env, PYTHONUTF8: "1", PYTHONUNBUFFERED: "1" } });
    p.stdout.on("data", (t) => res.write(t)); p.stderr.on("data", (t) => res.write(t));
    p.on("error", (e) => { ocupado = false; res.end(`\nFalhou: ${e.message}`); });
    p.on("exit", (codigo) => { if (codigo === 0) seguir(); else if (ocupado) { ocupado = false; res.end("\nFalhou. Nada mais foi feito; veja a mensagem acima."); } });
  };
  seguir();
}

/** O único perfil da ferramenta local é o operador que iniciou o servidor. */
export function protegerAdmin(senha) {
  const ativa = typeof senha === "string" && senha.trim().length >= 20;
  const esperado = ativa ? Buffer.from("Basic " + Buffer.from("admin:" + senha).toString("base64")) : null;
  return (req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    if (!permitido(req) || req.headers["sec-fetch-site"] === "cross-site") {
      res.writeHead(403).end();
      return;
    }
    if (!esperado) {
      res.writeHead(503, { "Content-Type": "application/json" }).end(JSON.stringify({ erro: "Defina ADMIN_SENHA no servidor local e reinicie." }));
      return;
    }
    const recebido = Buffer.from(req.headers.authorization ?? "");
    if (recebido.length !== esperado.length || !timingSafeEqual(recebido, esperado)) {
      res.writeHead(401, { "WWW-Authenticate": 'Basic realm="Administracao local", charset="UTF-8"', "Content-Type": "application/json" })
        .end(JSON.stringify({ erro: "Acesso reservado ao operador local." }));
      return;
    }
    next();
  };
}

export function servirAdmin(dados) {
  const admin = criarAdmin(dados);
  return async (req, res, next) => {
    const caminho = decodeURIComponent((req.url ?? "").split("?")[0]), [, rota, id] = caminho.split("/");
    const responder = (codigo, v) => { res.statusCode = codigo; res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify(v ?? { certo: true })); };
    try {
      if (!permitido(req)) return responder(403, { erro: "Só funciona neste computador." });
      if (req.method === "GET") {
        if (rota === "estado") return responder(200, admin.estado());
        if (rota === "questao") return responder(200, admin.questao(id));
        return next();
      }
      const v = await corpo(req);
      if (rota === "revisar") return responder(200, admin.revisar(id, v));
      if (rota === "comentar") return responder(200, admin.comentar(id, v));
      if (["pesos", "calendario", "edicao", "relatar", "responder"].includes(rota)) return responder(200, admin[rota](v));
      if (rota === "importar") return importar(v, res, dados);
      if (rota === "site") return execFile(process.execPath, [fileURLToPath(new URL("conteudo.mjs", import.meta.url))], (e, saida, erro) => (e ? responder(500, { erro: erro.slice(-600) }) : responder(200, { saida })));
      next();
    } catch (e) {
      if (!(e instanceof Recusa)) console.error(e);
      responder(e instanceof Recusa ? 400 : 500, { erro: e instanceof Recusa ? e.message : "Não deu para gravar. Veja o terminal." });
    }
  };
}
