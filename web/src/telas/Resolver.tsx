import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { Alternativas } from "../componentes/Alternativas.tsx";
import { Carregando, Falha, Icone, Janela, useTitulo } from "../componentes/basicos.tsx";
import { Ferramentas } from "../componentes/Ferramentas.tsx";
import { FalhaAoSalvar } from "../componentes/Moldura.tsx";
import { Marcado } from "../componentes/QuestaoTexto.tsx";
import { edicaoDaQuestao, nomeEdicao, urlRecorte, useIndice, useQuestoes, type Questao } from "../dados/conteudo.ts";
import { finalizar, mudarSessao, ordemDe, useSessao, type Sessao } from "../dados/sessoes.ts";
import { avisosEntre, formatar, pausar, restante, retomar } from "../nucleo/cronometro.ts";
import type { Aviso } from "../nucleo/sorteio.ts";
import type { Confianca } from "../nucleo/tipos.ts";

const CONFIANCAS: [Confianca, string][] = [["certeza", "Certeza"], ["duvida", "Dúvida"], ["chute", "Chute"]];

export function Resolver() {
  const { id = "" } = useParams();
  const s = useSessao(id);
  const { questoes, erro, tentarDeNovo } = useQuestoes(s?.ids ?? []);
  useTitulo(s?.titulo ?? "Simulado");
  if (!s) return <main className="pagina"><h1>Simulado não encontrado</h1><p>Ele pode ter sido feito em outro aparelho ou apagado do navegador.</p><p><Link to="/inicio">Ir para o início</Link></p></main>;
  if (erro) return <main className="pagina"><Falha tentar={tentarDeNovo} /></main>;
  if (!questoes) return <main className="pagina"><Carregando /></main>;
  return <Tela s={s} questoes={questoes} />;
}

function Tela({ s, questoes }: { s: Sessao; questoes: Map<string, Questao> }) {
  const ir = useNavigate();
  const [busca] = useSearchParams();
  const { disciplinas, temas, edicoes } = useIndice();
  const [janela, setJanela] = useState<null | "mapa" | "ferramentas" | "fim" | "original">(null);
  const [aviso, setAviso] = useState("");
  const topo = useRef<HTMLHeadingElement>(null);
  const entrou = useRef(Date.now());

  const revisando = s.finalizadaEm !== null;
  const q = questoes.get(s.ids[s.atual])!;
  const resposta = s.respostas[q.id];
  const corrigida = revisando || s.conferidas.includes(q.id);
  const pausada = !revisando && s.cronometro.pausadoEm !== null;
  const ordem = ordemDe(s, q);

  // Na revisão dos erros, Voltar e Próxima passam só pelos erros.
  const soErros = revisando && busca.get("so") === "erros";
  const trilha = s.ids.map((_, i) => i).filter((i) => !soErros || ["errada", "em_branco"].includes(s.resultado!.situacao[s.ids[i]]));
  const anterior = trilha.filter((i) => i < s.atual).at(-1);
  const proxima = trilha.find((i) => i > s.atual);

  /** Soma à questão atual o tempo desde a última marcação. */
  const marcarTempo = useCallback(() => {
    const agora = Date.now(), gasto = (agora - entrou.current) / 1000;
    entrou.current = agora;
    mudarSessao(s.id, (x) => {
      if (x.finalizadaEm || x.cronometro.pausadoEm !== null) return {};
      const qid = x.ids[x.atual], r = x.respostas[qid];
      return { respostas: { ...x.respostas, [qid]: { ...r, letra: r?.letra ?? null, segundos: Math.round(((r?.segundos ?? 0) + gasto) * 10) / 10 } } };
    });
  }, [s.id]);

  const irPara = (i: number | undefined) => {
    if (i === undefined) return;
    marcarTempo();
    mudarSessao(s.id, () => ({ atual: i }));
    setJanela(null);
    window.scrollTo(0, 0);
    topo.current?.focus({ preventScroll: true });
  };
  const encerrar = useCallback(() => {
    marcarTempo();
    finalizar(s.id, questoes);
    ir(`/simulado/${s.id}/resultado`, { replace: true });
  }, [marcarTempo, s.id, questoes, ir]);

  // No treino, o tempo para quando a página é fechada e volta quando ela abre. Na prova, ele não para.
  useEffect(() => {
    if (revisando) return;
    mudarSessao(s.id, (x) => ({ cronometro: retomar(x.cronometro, Date.now()) }));
    entrou.current = Date.now();
    const sair = () => { marcarTempo(); mudarSessao(s.id, (x) => (x.finalizadaEm ? {} : { cronometro: pausar(x.cronometro, Date.now()) })); };
    const voltar = (e: PageTransitionEvent) => { if (e.persisted) { entrou.current = Date.now(); mudarSessao(s.id, (x) => ({ cronometro: retomar(x.cronometro, Date.now()) })); } };
    window.addEventListener("pagehide", sair);
    window.addEventListener("pageshow", voltar);
    return () => { window.removeEventListener("pagehide", sair); window.removeEventListener("pageshow", voltar); sair(); };
  }, [s.id, revisando, marcarTempo]);

  const escolher = (l: (typeof ordem)[number]) =>
    mudarSessao(s.id, (x) => ({
      respostas: { ...x.respostas, [q.id]: { ...x.respostas[q.id], letra: l, em: Date.now() } },
      riscadas: { ...x.riscadas, [q.id]: (x.riscadas[q.id] ?? []).filter((r) => r !== l) },
    }));
  const alternarMarca = () => mudarSessao(s.id, (x) => ({ marcadas: x.marcadas.includes(q.id) ? x.marcadas.filter((m) => m !== q.id) : [...x.marcadas, q.id] }));
  const conferir = () => { marcarTempo(); mudarSessao(s.id, (x) => ({ conferidas: [...x.conferidas, q.id] })); };
  const alternarPausa = () => {
    marcarTempo();
    mudarSessao(s.id, (x) => ({ cronometro: x.cronometro.pausadoEm === null ? pausar(x.cronometro, Date.now()) : retomar(x.cronometro, Date.now()) }));
    entrou.current = Date.now();
  };

  const falta = !s.real && !corrigida;
  const principal = falta && resposta?.letra ? { texto: "Conferir", acao: conferir }
    : proxima !== undefined ? { texto: "Próxima", acao: () => irPara(proxima) }
      : revisando ? { texto: "Resultado", acao: () => ir(`/simulado/${s.id}/resultado`) }
        : { texto: "Finalizar", acao: () => setJanela("fim") };

  // A cada desenho, o atalho enxerga a questão atual.
  const teclas = useRef<(e: KeyboardEvent) => void>(() => {});
  teclas.current = (e) => {
    const alvo = e.target as HTMLElement;
    const digitando = alvo.matches("textarea, select, input:not([type=radio])");
    if (janela || pausada || digitando || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase(), posicao = "abcd".indexOf(k);
    if (k.length === 1 && posicao >= 0) { if (!corrigida) escolher(ordem[posicao]); }
    else if (e.key === "ArrowLeft") irPara(anterior);
    else if (e.key === "ArrowRight") irPara(proxima);
    else if (k === "r" && !revisando) alternarMarca();
    else if (e.key === "Enter" && !alvo.closest("button, a, summary")) principal.acao();
    else return;
    e.preventDefault();
  };
  useEffect(() => {
    const f = (e: KeyboardEvent) => teclas.current(e);
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, []);

  const respondidas = s.ids.filter((i) => s.respostas[i]?.letra).length;
  const brancas = s.ids.length - respondidas;
  const mostraAssunto = !s.real || revisando;
  const edicao = edicoes.find((e) => e.id === edicaoDaQuestao(q.id))!;
  const mapa = <Mapa s={s} aoIr={irPara} aoFinalizar={revisando ? undefined : () => setJanela("fim")} />;

  return (
    <div className="resolver">
      <header className="cabeca">
        <div>
          <Link className="botao so-icone" to={revisando ? `/simulado/${s.id}/resultado` : "/inicio"} aria-label={revisando ? "Voltar ao resultado" : "Sair. O progresso fica salvo"}><Icone nome="erro" /></Link>
          <h1 ref={topo} tabIndex={-1}><span className="so-leitor">Questão </span>{s.atual + 1} de {s.ids.length}</h1>
          {!revisando && (
            <>
              <Tempo s={s} aoAvisar={setAviso} aoAcabar={encerrar} />
              {s.cronometro.permitePausa && <button className="botao so-icone" aria-label="Pausar o tempo" onClick={alternarPausa}><Icone nome="pausa" /></button>}
              <button className="botao so-icone" aria-label="Calculadora e rascunho" onClick={() => setJanela("ferramentas")}><Icone nome="ferramentas" /></button>
            </>
          )}
        </div>
        <div className="progresso" role="progressbar" aria-label="Questões respondidas" aria-valuenow={respondidas} aria-valuemin={0} aria-valuemax={s.ids.length}><i style={{ width: `${(100 * respondidas) / s.ids.length}%` }} /></div>
      </header>

      {pausada ? (
        <main className="pagina estado">
          <h2>Tempo pausado</h2>
          <button className="botao principal" autoFocus onClick={alternarPausa}>Continuar</button>
        </main>
      ) : (
        <main className="pagina questao" key={q.id}>
          <FalhaAoSalvar />
          <div role="status">{aviso && <p className="faixa">{aviso}</p>}</div>
          {s.atual === 0 && !revisando && s.avisos.map((a, i) => <p key={i} className="faixa">{textoAviso(a, disciplinas)}</p>)}
          {mostraAssunto && <p className="apoio">{disciplinas.find((d) => d.slug === q.disciplina)?.nome}, {temas.find((t) => t.slug === q.tema)?.nome}</p>}
          {q.apoio_md && <div className="enunciado apoio-texto"><Marcado md={q.apoio_md} q={q} /></div>}
          <div className="enunciado"><Marcado md={q.enunciado_md} q={q} /></div>
          <Alternativas q={q} ordem={ordem} escolhida={resposta?.letra ?? null} corrigida={corrigida} riscadas={s.riscadas[q.id]} aoEscolher={escolher}
            aoRiscar={(l) => mudarSessao(s.id, (x) => {
              const r = x.riscadas[q.id] ?? [];
              return { riscadas: { ...x.riscadas, [q.id]: r.includes(l) ? r.filter((y) => y !== l) : [...r, l] } };
            })} />
          {!corrigida && resposta?.letra && (
            <fieldset className="segmentos">
              <legend>Quanta certeza você tem?</legend>
              <div>{CONFIANCAS.map(([v, t]) => (
                <label key={v}><input type="radio" name="certeza" checked={resposta.confianca === v}
                  onChange={() => mudarSessao(s.id, (x) => ({ respostas: { ...x.respostas, [q.id]: { ...x.respostas[q.id], confianca: v } } }))} />{t}</label>
              ))}</div>
            </fieldset>
          )}
          {corrigida && (
            <section className="correcao" aria-label="Sobre a questão">
              {q.anulada ? <p className="faixa">Questão anulada pela banca. Vale ponto para todos.</p>
                : revisando && !resposta?.letra && <p className="faixa">Você deixou esta questão em branco.</p>}
              {q.vigencia !== "vigente" && <p className="faixa"><Icone nome="aviso" /><span><b>{q.vigencia === "desatualizada" ? "Questão desatualizada." : "Pode estar desatualizada."}</b> {q.vigencia_motivo}</span></p>}
              {q.ordem_sorteada && s.modo === "oficial" && <p className="apoio">A ordem das alternativas é nossa: o arquivo oficial não tem letras.</p>}
              {q.normas.length > 0 && <p className="apoio">Normas citadas: {q.normas.join(", ")}.</p>}
              <p className="apoio">Questão {q.numero} da {nomeEdicao(edicao)}, {edicao.banca}.</p>
              <button className="botao contorno" onClick={() => setJanela("original")}>Ver original</button>
            </section>
          )}
        </main>
      )}

      <aside className="painel" aria-label="Mapa das questões">{mapa}</aside>
      <div className="barra acoes">
        <button className="item" disabled={anterior === undefined || pausada} onClick={() => irPara(anterior)}><Icone nome="voltar" />Voltar</button>
        <button className="item so-celular" onClick={() => setJanela("mapa")}><Icone nome="mapa" />Mapa</button>
        <button className="item" disabled={revisando || pausada} aria-pressed={s.marcadas.includes(q.id)} onClick={alternarMarca}><Icone nome="marcar" />{s.marcadas.includes(q.id) ? "Marcada" : "Marcar"}</button>
        <button className="botao principal" disabled={pausada} onClick={principal.acao}>{principal.texto}</button>
      </div>

      <Janela titulo="Mapa das questões" aberta={janela === "mapa"} aoFechar={() => setJanela(null)}>{mapa}</Janela>
      <Janela titulo="Calculadora e rascunho" aberta={janela === "ferramentas"} aoFechar={() => setJanela(null)}>
        <Ferramentas rascunho={s.rascunho} aoEscrever={(t) => mudarSessao(s.id, () => ({ rascunho: t }))} />
      </Janela>
      <Janela titulo="Finalizar e corrigir?" aberta={janela === "fim"} aoFechar={() => setJanela(null)}
        descricao={brancas ? `${brancas === 1 ? "1 questão está" : `${brancas} questões estão`} em branco e ${brancas === 1 ? "conta" : "contam"} como erro. Depois de finalizar, não dá para mudar.` : "Todas foram respondidas. Depois de finalizar, não dá para mudar."}>
        <div className="acoes-linha">
          <button className="botao principal" onClick={encerrar}>Finalizar e corrigir</button>
          <button className="botao contorno" onClick={() => setJanela(null)}>Continuar respondendo</button>
        </div>
      </Janela>
      <Janela titulo="Questão original" aberta={janela === "original"} aoFechar={() => setJanela(null)}>
        <Original key={q.id} q={q} />
      </Janela>
    </div>
  );
}

function Original({ q }: { q: Questao }) {
  const [falhou, setFalhou] = useState(false);
  if (falhou) return <p>A imagem não está disponível agora.</p>;
  return (
    <>
      {q.ordem_sorteada && <p className="apoio">A imagem para no enunciado, porque o arquivo oficial mostra a resposta.</p>}
      <img className="original" src={urlRecorte(q.recorte_url)} alt={`Imagem da questão ${q.numero} na prova oficial`} onError={() => setFalhou(true)} />
    </>
  );
}

/** Desenha o tempo sozinho, para o relógio não redesenhar a questão a cada segundo. */
function Tempo({ s, aoAvisar, aoAcabar }: { s: Sessao; aoAvisar: (t: string) => void; aoAcabar: () => void }) {
  const [agora, setAgora] = useState(Date.now);
  const antes = useRef(restante(s.cronometro, agora));
  const c = s.cronometro, real = s.real;
  useEffect(() => {
    const tique = () => {
      const t = Date.now(), r = restante(c, t);
      const cruzados = avisosEntre(c, antes.current, r);
      if (cruzados.length) aoAvisar(`Faltam ${cruzados.at(-1)} minutos.`);
      if (r === 0) {
        if (real) { aoAcabar(); return; }
        if (antes.current > 0) aoAvisar("O tempo acabou. Você pode continuar respondendo.");
      }
      antes.current = r;
      setAgora(t);
    };
    tique();
    const relogio = setInterval(tique, 1000);
    return () => clearInterval(relogio);
  }, [c, real, aoAvisar, aoAcabar]);
  return <span className="tempo" role="timer" aria-label="Tempo restante">{formatar(restante(c, agora))}</span>;
}

function Mapa({ s, aoIr, aoFinalizar }: { s: Sessao; aoIr: (i: number) => void; aoFinalizar?: () => void }) {
  const estado = (id: string) => {
    const sit = s.resultado?.situacao[id];
    if (sit) return { certa: ["certa", "certa"], anulada: ["certa", "anulada"], errada: ["errada", "errada"], em_branco: ["errada", "em branco"] }[sit];
    return s.respostas[id]?.letra ? ["respondida", "respondida"] : ["", "em branco"];
  };
  const conta = s.ids.filter((i) => s.respostas[i]?.letra).length;
  return (
    <>
      <p className="apoio">{conta} respondidas, {s.ids.length - conta} em branco, {s.marcadas.length} marcadas</p>
      <ol className="mapa">
        {s.ids.map((id, i) => {
          const [classe, nome] = estado(id), marcada = s.marcadas.includes(id);
          return (
            <li key={id}>
              <button className={`${classe} ${marcada ? "marcada" : ""}`} aria-current={i === s.atual ? "step" : undefined}
                aria-label={`Questão ${i + 1}, ${nome}${marcada ? ", marcada" : ""}`} onClick={() => aoIr(i)}>
                {i + 1}{classe === "certa" ? <Icone nome="certo" /> : classe === "errada" ? <Icone nome="erro" /> : null}
              </button>
            </li>
          );
        })}
      </ol>
      {aoFinalizar && <button className="botao contorno largo" onClick={aoFinalizar}>Finalizar e corrigir</button>}
    </>
  );
}

function textoAviso(a: Aviso, disciplinas: { slug: string; nome: string }[]): string {
  const nome = (s: string) => disciplinas.find((d) => d.slug === s)?.nome ?? s;
  if (a.tipo === "completada") return `Faltaram questões de ${nome(a.falta)}: ${a.quantidade} ${a.quantidade === 1 ? "foi trocada" : "foram trocadas"} por ${nome(a.com)}.`;
  if (a.tipo === "repetida") return `${a.quantidade === 1 ? "1 questão apareceu" : `${a.quantidade} questões apareceram`} em um dos seus últimos 3 simulados, por falta de outras.`;
  return `Só havia ${a.disponiveis} questões das ${a.pedidas} pedidas.`;
}
