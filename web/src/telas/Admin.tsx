import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { Alternativas } from "../componentes/Alternativas.tsx";
import { Icone, Opcoes, useTitulo } from "../componentes/basicos.tsx";
import { Marcado } from "../componentes/QuestaoTexto.tsx";
import { api } from "../dados/admin.ts";
import { dataBR, urlRecorte, type DataPrevista, type Questao } from "../dados/conteudo.ts";
import { LETRAS } from "../nucleo/tipos.ts";
import { quantos } from "./Estudar.tsx";

interface Linha { id: string; tema: string; status: string; vigencia: string; incerta: boolean; comentario: null | "diverge" | "sem_revisao" | "revisado" }
interface Revisao { questao: string; campo: string; de: unknown; para: unknown; motivo: string; em: string }
interface Relato { id: number; questao: string; texto: string; em: string; status: "aberto" | "respondido"; resposta: string | null }
interface Estado {
  questoes: Linha[]; ignoradas: Revisao[]; relatos: Relato[]; calendario: DataPrevista[]; edicoes: string[];
  pesos: { slug: string; nome: string; peso: number }[]; temas: { slug: string; nome: string; disciplina: string }[];
}
const FILAS: [string, string, (q: Linha) => boolean][] = [
  ["diverge", "Comentário com outra resposta", (q) => q.comentario === "diverge"], ["incerta", "Classificação incerta", (q) => q.incerta],
  ["falha", "Falha na importação", (q) => q.status !== "valida"], ["vigencia", "Pode estar desatualizada", (q) => q.vigencia === "revisar"],
  ["comentario", "Comentário sem revisão", (q) => q.comentario === "sem_revisao"], ["todas", "Todas", () => true],
];
const useEstado = () => useSuspenseQuery({ queryKey: ["admin"], queryFn: () => api<Estado>("estado"), staleTime: 0 }).data;

/** Envia e mostra o que aconteceu. */
function useEnvio() {
  const [recado, setRecado] = useState(""), [erro, setErro] = useState(""), [enviando, setEnviando] = useState(false), cliente = useQueryClient();
  const enviar = async (rota: string, corpo: object, certo: string) => {
    setErro(""); setRecado(""); setEnviando(true);
    try { await api(rota, corpo); await cliente.invalidateQueries({ queryKey: ["admin"] }); setRecado(certo); return true; }
    catch (e) { setErro((e as Error).message); return false; }
    finally { setEnviando(false); }
  };
  return { enviar, enviando, aviso: <><p role="status" className="verde">{recado}</p><p role="alert" className="vermelho">{erro}</p></> };
}
const campos = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>; };

export function Admin() {
  useTitulo("Administração");
  const [url, setUrl] = useSearchParams(), aba = url.get("aba") ?? "questoes", e = useEstado(), site = useEnvio(), abertos = e.relatos.filter((r) => r.status === "aberto").length;
  return (
    <>
      <h1>Administração</h1>
      <p className="apoio">Só existe neste computador e grava em <code>dados/</code>. Quem usa o site vê a mudança depois que você atualizar o site e publicar de novo.</p>
      <div className="acoes-linha"><button className="botao principal" disabled={site.enviando} onClick={() => site.enviar("site", {}, "Site atualizado. Recarregue as outras abas.")}>Atualizar o site</button></div>
      {site.aviso}
      {e.ignoradas.length > 0 && <p className="faixa">Sem efeito, porque a importação mudou o valor de partida: {e.ignoradas.map((r) => `${r.questao} (${NOMES[r.campo]})`).join(", ")}. Refaça a revisão se ainda for o caso.</p>}
      <Opcoes titulo="O que administrar" nome="aba" valor={aba} aoMudar={(a) => setUrl({ aba: a }, { replace: true })}
        opcoes={[["questoes", "Questões"], ["relatos", `Relatos${abertos ? ` (${abertos})` : ""}`], ["pesos", "Pesos"], ["datas", "Datas"], ["importar", "Importar"]]} />
      {aba === "questoes" ? <Fila e={e} /> : aba === "relatos" ? <Relatos relatos={e.relatos} /> : aba === "pesos" ? <Pesos pesos={e.pesos} /> : aba === "datas" ? <Datas datas={e.calendario} /> : <Importar edicoes={e.edicoes} />}
    </>
  );
}

function Fila({ e }: { e: Estado }) {
  const [url, setUrl] = useSearchParams(), fila = url.get("fila") ?? "diverge", busca = url.get("busca") ?? "", [limite, setLimite] = useState(30);
  const lista = e.questoes.filter(FILAS.find(([f]) => f === fila)?.[2] ?? (() => true)).filter((q) => q.id.toLowerCase().startsWith(busca.toLowerCase()));
  const mudar = (k: string, v: string) => { setUrl((u) => { u.set(k, v); return u; }, { replace: true }); setLimite(30); };
  return (
    <>
      <label className="campo">Fila<select value={fila} onChange={(x) => mudar("fila", x.target.value)}>{FILAS.map(([f, nome, passa]) => <option key={f} value={f}>{nome}: {e.questoes.filter(passa).length}</option>)}</select></label>
      <label className="campo">Edição ou questão<input type="search" value={busca} placeholder="2024.2-38" onChange={(x) => mudar("busca", x.target.value)} /></label>
      <p role="status" className="contador apoio">{lista.length ? quantos(lista.length, "questão", "questões") : "Nenhuma questão nesta fila."}</p>
      <ul className="pautado">{lista.slice(0, limite).map((q) => <li key={q.id}><Link className="registro" to={`/admin/${q.id}?fila=${fila}`}><span><b>{q.id}</b><span className="apoio">{e.temas.find((t) => t.slug === q.tema)?.nome}</span></span><Icone nome="seta" /></Link></li>)}</ul>
      {lista.length > limite && <button className="botao contorno largo mais" onClick={() => setLimite(limite + 30)}>Mostrar mais</button>}
    </>
  );
}

const NOMES: Record<string, string> = { tema: "tema", dificuldade: "dificuldade", vigencia: "vigência", vigencia_motivo: "motivo da vigência", gabarito: "gabarito", confianca_classificacao: "certeza da classificação" };

export function AdminQuestao() {
  const { id = "" } = useParams();
  return <Revisar key={id} id={id} />;
}
function Revisar({ id }: { id: string }) {
  const [url] = useSearchParams(), e = useEstado(), ir = useNavigate();
  const { q, revisoes, comentario } = useSuspenseQuery({ queryKey: ["admin", id], queryFn: () => api<{ q: Questao; revisoes: Revisao[]; comentario: string }>(`questao/${id}`), staleTime: 0 }).data;
  const dados = useEnvio(), texto = useEnvio(), fila = url.get("fila") ?? "todas", [vigencia, setVigencia] = useState(q.vigencia);
  useTitulo(`Revisar ${id}`);
  const passa = FILAS.find(([f]) => f === fila)?.[2] ?? (() => true), naFila = e.questoes.filter((x) => passa(x) || x.id === id), seguinte = naFila[naFila.findIndex((x) => x.id === id) + 1];
  const nomeTema = (v: unknown) => e.temas.find((t) => t.slug === v)?.nome ?? String(v ?? "vazio");
  return (
    <>
      <p className="linha-topo"><Link to={`/admin?fila=${fila}`}>Fila</Link> {seguinte && <button className="botao" onClick={() => ir(`/admin/${seguinte.id}?fila=${fila}`)}>Próxima da fila<Icone nome="seta" /></button>}</p>
      <h1>{id}</h1>
      {q.vigencia !== "vigente" && <p className="faixa">{q.vigencia_motivo}</p>}
      <div className="lado-original">
        <section aria-label="Texto importado">
          {q.apoio_md && <div className="enunciado apoio-texto"><Marcado md={q.apoio_md} q={q} /></div>}
          <div className="enunciado"><Marcado md={q.enunciado_md} q={q} /></div>
          <Alternativas q={q} ordem={[...LETRAS]} escolhida={null} corrigida />
        </section>
        <section aria-label="Imagem original"><img className="original" src={urlRecorte(q.recorte_url)} alt={`Imagem da questão ${q.numero} na prova oficial`} /></section>
      </div>
      <h2>Classificação, vigência e gabarito</h2>
      <form key={`${id}-${revisoes.length}`} onSubmit={(ev) => {
        const c = campos(ev), novo = { tema: c.tema, dificuldade: Number(c.dificuldade), vigencia: c.vigencia, vigencia_motivo: c.vigencia === "vigente" ? null : c.vigencia_motivo || null, gabarito: c.gabarito, ...(c.conferida && { confianca_classificacao: 1 }) };
        void dados.enviar(`revisar/${id}`, { ...novo, motivo: c.motivo }, "Salvo, com o valor anterior no histórico.");
      }}>
        <label className="campo">Tema<select name="tema" defaultValue={q.tema}>{[...new Set(e.temas.map((t) => t.disciplina))].map((d) => <optgroup key={d} label={d}>{e.temas.filter((t) => t.disciplina === d).map((t) => <option key={t.slug} value={t.slug}>{t.nome}</option>)}</optgroup>)}</select></label>
        <div className="filtros">
          <label className="campo">Dificuldade<select name="dificuldade" defaultValue={q.dificuldade}><option value={1}>Fácil</option><option value={2}>Média</option><option value={3}>Difícil</option></select></label>
          <label className="campo">Gabarito<select name="gabarito" defaultValue={q.anulada ? "ANULADA" : q.gabarito!}>{LETRAS.map((l) => <option key={l}>{l}</option>)}<option value="ANULADA">Anulada</option></select></label>
          <label className="campo">Vigência<select name="vigencia" value={vigencia} onChange={(x) => setVigencia(x.target.value as Questao["vigencia"])}><option value="vigente">Vigente</option><option value="revisar">Pode estar desatualizada</option><option value="desatualizada">Desatualizada</option></select></label>
        </div>
        {vigencia !== "vigente" && <label className="campo">O que mudou na norma<textarea name="vigencia_motivo" rows={2} defaultValue={q.vigencia_motivo ?? ""} /></label>}
        {q.confianca_classificacao < 1 && <div className="marcas"><label><input type="checkbox" name="conferida" />Conferi a classificação</label></div>}
        <label className="campo">Motivo da mudança<input name="motivo" required maxLength={1000} placeholder="Retificação publicada em…" /></label>
        <button className="botao principal" disabled={dados.enviando}>Salvar</button>
      </form>
      {dados.aviso}
      <h2>Comentário</h2>
      {q.anulada ? <p>Questão anulada não tem comentário.</p> : (
        <form key={`c-${id}`} onSubmit={(ev) => { const c = campos(ev); void texto.enviar(`comentar/${id}`, { bloco: c.bloco, revisado: !!c.revisado }, "Comentário salvo."); }}>
          <label className="campo">Um campo por linha: Resposta, Certa, as letras erradas, Conta e Norma<textarea name="bloco" rows={10} defaultValue={comentario || "Resposta: \nCerta: \n"} /></label>
          <p className="apoio">Só é publicado se a resposta for igual ao gabarito, que é {q.gabarito}.</p>
          <div className="marcas"><label><input type="checkbox" name="revisado" defaultChecked={/^Revisado: /m.test(comentario)} />Li e conferi este comentário. O selo passa a dizer que foi revisado.</label></div>
          <button className="botao contorno" disabled={texto.enviando}>Salvar comentário</button>
        </form>
      )}
      {texto.aviso}
      <h2>Histórico</h2>
      {revisoes.length ? <ul className="lista">{[...revisoes].reverse().map((r, i) => <li key={i}>{dataBR(r.em)}: {NOMES[r.campo]}, de {r.campo === "tema" ? nomeTema(r.de) : String(r.de ?? "vazio")} para {r.campo === "tema" ? nomeTema(r.para) : String(r.para ?? "vazio")}. {r.motivo}</li>)}</ul> : <p className="apoio">Sem mudanças desde a importação.</p>}
    </>
  );
}

function Relatos({ relatos }: { relatos: Relato[] }) {
  const { enviar, enviando, aviso } = useEnvio();
  return (
    <>
      <h2>Abertos</h2>
      {!relatos.some((r) => r.status === "aberto") && <p>Nenhum relato para responder.</p>}
      {relatos.filter((r) => r.status === "aberto").map((r) => (
        <form key={r.id} className="acao" onSubmit={(ev) => void enviar("responder", { id: r.id, resposta: campos(ev).resposta }, "Relato respondido.")}>
          <p><Link to={`/admin/${r.questao}`}>{r.questao}</Link>, {dataBR(r.em)}</p>
          <p>{r.texto}</p>
          <label className="campo">O que foi feito<textarea name="resposta" rows={2} required /></label>
          <button className="botao contorno" disabled={enviando}>Marcar como respondido</button>
        </form>
      ))}
      <h2>Registrar relato recebido por e-mail</h2>
      <form onSubmit={async (ev) => { const f = ev.currentTarget; if (await enviar("relatar", campos(ev), "Relato registrado.")) f.reset(); }}>
        <label className="campo">Questão<input name="questao" required placeholder="2024.2-38" /></label>
        <label className="campo">Relato, sem dados pessoais<textarea name="texto" rows={3} required /></label>
        <button className="botao contorno" disabled={enviando}>Registrar</button>
      </form>
      {aviso}
      {relatos.some((r) => r.status === "respondido") && <details><summary>Respondidos</summary><ul className="lista">{relatos.filter((r) => r.status === "respondido").reverse().map((r) => <li key={r.id}><Link to={`/admin/${r.questao}`}>{r.questao}</Link>: {r.texto} <b>Resposta:</b> {r.resposta}</li>)}</ul></details>}
    </>
  );
}

function Pesos({ pesos }: { pesos: Estado["pesos"] }) {
  const { enviar, enviando, aviso } = useEnvio(), [v, setV] = useState(() => Object.fromEntries(pesos.map((p) => [p.slug, p.peso]))), soma = Object.values(v).reduce((a, b) => a + b, 0);
  return (
    <form onSubmit={(ev) => { ev.preventDefault(); void enviar("pesos", v, "Pesos salvos."); }}>
      <h2>Questões por disciplina no simulado</h2>
      <div className="filtros">{pesos.map((p) => <label key={p.slug} className="campo">{p.nome}<input type="number" min={0} max={50} required value={v[p.slug]} onChange={(x) => setV({ ...v, [p.slug]: x.target.valueAsNumber || 0 })} /></label>)}</div>
      <p role="status" className={soma === 50 ? "contador" : "contador vermelho"}>Soma: {soma} de 50</p>
      <button className="botao principal" disabled={enviando || soma !== 50}>Salvar pesos</button>
      {aviso}
    </form>
  );
}

function Datas({ datas }: { datas: DataPrevista[] }) {
  const { enviar, enviando, aviso } = useEnvio(), [v, setV] = useState(datas);
  const mudar = (i: number, x: Partial<DataPrevista>) => setV(v.map((d, k) => (k === i ? { ...d, ...x } : d)));
  return (
    <form onSubmit={(ev) => { ev.preventDefault(); void enviar("calendario", { datas: v }, "Datas salvas."); }}>
      <h2>Próximas provas</h2>
      {v.map((d, i) => (
        <fieldset key={i} className="prova-futura">
          <legend>{d.edicao || "Nova prova"}</legend>
          <div className="filtros">
            <label className="campo">Edição<input value={d.edicao} required placeholder="2028.1" onChange={(x) => mudar(i, { edicao: x.target.value })} /></label>
            <label className="campo">Prova<input type="date" required value={d.data_prova} onChange={(x) => mudar(i, { data_prova: x.target.value })} /></label>
            <label className="campo">Inscrição abre<input type="date" value={d.inscricao_inicio ?? ""} onChange={(x) => mudar(i, { inscricao_inicio: x.target.value || null })} /></label>
            <label className="campo">Inscrição fecha<input type="date" value={d.inscricao_fim ?? ""} onChange={(x) => mudar(i, { inscricao_fim: x.target.value || null })} /></label>
          </div>
          <label className="campo">Situação<select value={d.status_data} onChange={(x) => mudar(i, { status_data: x.target.value as DataPrevista["status_data"] })}><option value="prevista">Prevista</option><option value="confirmada">Confirmada em edital</option></select></label>
          <label className="campo">Fonte oficial<input type="url" required value={d.fonte_url} onChange={(x) => mudar(i, { fonte_url: x.target.value })} /></label>
        </fieldset>
      ))}
      <div className="acoes-linha">
        <button className="botao principal" disabled={enviando}>Salvar datas</button>
        <button type="button" className="botao contorno" onClick={() => setV([...v, { edicao: "", data_prova: "", inscricao_inicio: null, inscricao_fim: null, status_data: "prevista", fonte_url: "" }])}>Acrescentar prova</button>
      </div>
      {aviso}
    </form>
  );
}

function Importar({ edicoes }: { edicoes: string[] }) {
  const { enviar, enviando, aviso } = useEnvio(), [edicao, setEdicao] = useState(edicoes[0]), [saida, setSaida] = useState(""), [rodando, setRodando] = useState(false), cliente = useQueryClient();
  const rodar = async (acao: string) => {
    setSaida("Começando…\n"); setRodando(true);
    try { await api("importar", { acao, edicao }, (t) => setSaida((s) => s + t)); await cliente.invalidateQueries({ queryKey: ["admin"] }); }
    catch (e) { setSaida((s) => `${s}\n${(e as Error).message}`); }
    setRodando(false);
  };
  return (
    <>
      <h2>Importar ou atualizar</h2>
      <p className="apoio">Baixa os arquivos do site oficial. "Buscar gabarito novo" troca as respostas que mudaram, e o que você revisou à mão continua valendo se o valor de partida for o mesmo.</p>
      <label className="campo">Edição<select value={edicao} onChange={(x) => setEdicao(x.target.value)}>{edicoes.map((x) => <option key={x}>{x}</option>)}</select></label>
      <div className="acoes-linha">
        <button className="botao principal" disabled={rodando} onClick={() => rodar("importar")}>Importar prova</button>
        <button className="botao contorno" disabled={rodando} onClick={() => rodar("gabarito")}>Buscar gabarito novo</button>
      </div>
      {saida && <pre className="saida" role="log" tabIndex={0}>{saida}</pre>}
      <h2>Nova edição</h2>
      <form onSubmit={async (ev) => { const c = campos(ev), f = ev.currentTarget; if (await enviar("edicao", c, `Edição ${c.id} na lista. Já dá para importar.`)) { setEdicao(c.id); f.reset(); } }}>
        <div className="filtros">
          <label className="campo">Edição<input name="id" required placeholder="2027.1" /></label>
          <label className="campo">Data da prova<input name="data_prova" type="date" required /></label>
        </div>
        <label className="campo">Página oficial<input name="pagina" type="url" required placeholder="https://conhecimento.fgv.br/exames/cfc/2027.1" /></label>
        <label className="campo">PDF da prova, se a página não listar<input name="prova" type="url" /></label>
        <label className="campo">PDF do gabarito, se a página não listar<input name="gabarito" type="url" /></label>
        <button className="botao contorno" disabled={enviando}>Acrescentar edição</button>
      </form>
      {aviso}
    </>
  );
}
