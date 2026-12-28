import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { Alternativas } from "../componentes/Alternativas.tsx";
import { Carregando, Falha, Icone, Janela, useTitulo } from "../componentes/basicos.tsx";
import { Lancamento, SeloIA, Texto } from "../componentes/estudo.tsx";
import { Ficha } from "../componentes/vida.tsx";
import { Marcado } from "../componentes/QuestaoTexto.tsx";
import { baixar, importar, lerLado, nomeDoBaralho, novoId, paraLinhas } from "../dados/baralhos.ts";
import { useIndice, useQuestoes, type Questao } from "../dados/conteudo.ts";
import { diario, excluirCartao, proprios, revisoes, useCartoes } from "../dados/estudo.ts";
import { avaliar, esconder, intervalo, NOTAS, previa, revelar, temLacuna, TIPOS, vencidos, type Cartao, type Nota, type TipoCartao } from "../nucleo/cartoes.ts";
import { lerCsv, paraCsv } from "../nucleo/csv.ts";
import { chaveDia } from "../nucleo/dias.ts";
import { LETRAS, type Letra } from "../nucleo/tipos.ts";
import { quantos } from "./Estudar.tsx";

const NOVOS_POR_VEZ = 10;
/** Cartão que volta em menos tempo que isto é repetido ainda nesta revisão. */
const AINDA_AGORA = 20 * 60_000;

export function Cartoes() {
  useTitulo("Cartões");
  const cartoes = useCartoes(), r = revisoes.usar(), { disciplinas } = useIndice(), agora = Date.now();
  const [criando, setCriando] = useState(false), [recado, setRecado] = useState("");
  const arquivo = useRef<HTMLInputElement>(null);
  const deHoje = vencidos(r, cartoes.map((c) => c.id), agora).length;
  const grupos = new Map<string, Cartao[]>(disciplinas.map((d) => [d.slug, []]));
  for (const c of cartoes) grupos.set(c.baralho, [...(grupos.get(c.baralho) ?? []), c]);
  const linhas = (bs: [string, Cartao[]][]) => (
    <ul className="pautado">
      {bs.map(([b, cs]) => {
        const v = vencidos(r, cs.map((c) => c.id), agora).length, novos = cs.filter((c) => !r[c.id]).length;
        return (
          <li key={b}><Link className="registro" to={`/cartoes/baralho/${encodeURIComponent(b)}`}>
            <Ficha disciplina={b} /><span><b>{nomeDoBaralho(b, disciplinas)}</b><span className="apoio">{quantos(cs.length, "cartão", "cartões")}{novos > 0 && `, ${quantos(novos, "novo", "novos")}`}</span></span>
            {v > 0 && <span className="valor titulo">{v}<span className="so-leitor"> para revisar</span></span>}<Icone nome="seta" />
          </Link></li>
        );
      })}
    </ul>
  );
  const prontos = new Set(disciplinas.map((d) => d.slug)), todos = [...grupos].filter(([, cs]) => cs.length);
  const meus = todos.filter(([b]) => !prontos.has(b)), minhas = proprios.usar().lista;
  const semQuestoes = minhas.filter((c) => c.tipo !== "questao");
  const receber = async (f: File | undefined) => {
    if (!f) return;
    const ls = lerCsv(await f.text());
    if (!ls.length) return setRecado("Não achei cartões nesse arquivo. Ele precisa ter frente e verso em colunas.");
    const x = importar(ls, cartoes, disciplinas);
    setRecado(`${quantos(x.novos, "cartão importado", "cartões importados")}.${x.repetidos ? ` ${quantos(x.repetidos, "já existia", "já existiam")}.` : ""}`);
  };
  return (
    <>
      <h1>Cartões</h1>
      <section className="acao">
        <h2>{deHoje ? `${quantos(deHoje, "cartão", "cartões")} para revisar` : "Nenhum cartão para agora"}</h2>
        <p className="apoio">{deHoje ? "Cada cartão volta quando você está quase esquecendo." : "Escolha um baralho abaixo para começar cartões novos."}</p>
        {deHoje > 0 && <Link className="botao principal largo" to="/cartoes/revisar">Revisar {quantos(deHoje, "cartão", "cartões")}</Link>}
      </section>
      {meus.length > 0 && <><h2>Seus baralhos</h2>{linhas(meus)}</>}
      <h2>Prontos, por disciplina</h2>
      {linhas(todos.filter(([b]) => prontos.has(b)))}
      <h2>Seus cartões</h2>
      <div className="acoes-linha">
        <button className="botao contorno" onClick={() => setCriando(true)}>Criar cartão</button>
        <button className="botao contorno" onClick={() => arquivo.current!.click()}>Importar CSV</button>
        {semQuestoes.length > 0 && <button className="botao contorno" onClick={() => baixar("cartoes.csv", paraCsv(paraLinhas(semQuestoes, disciplinas)), "text/csv")}>Exportar CSV</button>}
      </div>
      <input ref={arquivo} className="so-leitor" type="file" tabIndex={-1} aria-label="Arquivo CSV" accept=".csv,.txt,text/csv,text/plain" onChange={(e) => { void receber(e.target.files?.[0]); e.target.value = ""; }} />
      <p role="status">{recado}</p>
      <p className="apoio">O arquivo funciona no Anki. Cartões feitos de questões não entram no arquivo.</p>
      <Janela titulo="Criar cartão" aberta={criando} aoFechar={() => setCriando(false)}><Criar aoCriar={() => { setCriando(false); setRecado("Cartão criado."); }} /></Janela>
    </>
  );
}

function Criar({ aoCriar }: { aoCriar: () => void }) {
  const { disciplinas } = useIndice(), { lista } = proprios.usar();
  const [tipo, setTipo] = useState<TipoCartao>("conceito"), [baralho, setBaralho] = useState("Meus cartões");
  const [frente, setFrente] = useState(""), [verso, setVerso] = useState(""), [d, setD] = useState(""), [c, setC] = useState(""), [erro, setErro] = useState("");
  const outros = [...new Set(["Meus cartões", ...lista.filter((x) => x.tipo !== "questao").map((x) => x.baralho), ...disciplinas.map((x) => x.slug)])];
  const lancamento = tipo === "lancamento";
  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      const debito = lerLado(d), credito = lerLado(c);
      if (tipo === "lacuna" && !temLacuna(frente)) return setErro("Ponha entre {{ e }} o trecho que deve ficar escondido.");
      if (lancamento && (!debito || !credito)) return setErro("Em cada linha, escreva a conta e o valor. Exemplo: Caixa 1.000,00");
      const nome = baralho.trim();
      proprios.mudar((p) => ({ lista: [...p.lista, {
        id: novoId(), tipo, baralho: disciplinas.find((x) => x.nome === nome)?.slug ?? nome, frente: frente.trim(), verso: verso.trim(),
        ...(lancamento ? { debito: debito!, credito: credito! } : {}),
      }] }));
      aoCriar();
    }}>
      <label className="campo">Tipo<select value={tipo} onChange={(e) => { setTipo(e.target.value as TipoCartao); setErro(""); }}>{TIPOS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
      <label className="campo">Baralho<input required maxLength={80} list="baralhos" value={baralho} onChange={(e) => setBaralho(e.target.value)} /></label>
      <datalist id="baralhos">{outros.map((b) => <option key={b} value={nomeDoBaralho(b, disciplinas)} />)}</datalist>
      <label className="campo">{lancamento ? "Fato" : "Frente"}<textarea required rows={3} value={frente} onChange={(e) => setFrente(e.target.value)} placeholder={tipo === "lacuna" ? "O ativo é um recurso {{controlado}} pela entidade." : undefined} /></label>
      {lancamento && <>
        <label className="campo">Débito<textarea required rows={2} value={d} onChange={(e) => setD(e.target.value)} placeholder="Estoques 1.000,00" /></label>
        <label className="campo">Crédito<textarea required rows={2} value={c} onChange={(e) => setC(e.target.value)} placeholder="Fornecedores 1.000,00" /></label>
      </>}
      <label className="campo">{lancamento || tipo === "lacuna" ? "Comentário (opcional)" : "Verso"}<textarea required={!lancamento && tipo !== "lacuna"} rows={3} value={verso} onChange={(e) => setVerso(e.target.value)} /></label>
      <p role="alert" className="vermelho">{erro}</p>
      <button className="botao principal largo">Criar cartão</button>
    </form>
  );
}

export function Baralho() {
  const { nome = "" } = useParams(), { disciplinas } = useIndice(), r = revisoes.usar();
  const cartoes = useCartoes().filter((c) => c.baralho === nome), titulo = nomeDoBaralho(nome, disciplinas);
  const meus = new Set(proprios.usar().lista.map((c) => c.id));
  useTitulo(titulo);
  if (!cartoes.length) return <><h1>Baralho vazio</h1><p><Link to="/cartoes">Ver todos os baralhos</Link></p></>;
  const v = vencidos(r, cartoes.map((c) => c.id), Date.now()).length, novos = Math.min(NOVOS_POR_VEZ, cartoes.filter((c) => !r[c.id]).length);
  const proximo = Math.min(...cartoes.map((c) => r[c.id]?.proxima ?? Infinity)), exportaveis = paraLinhas(cartoes, disciplinas);
  return (
    <>
      <p><Link to="/cartoes">Cartões</Link></p>
      <h1>{titulo}</h1>
      <p className="apoio">{quantos(cartoes.length, "cartão", "cartões")}. {v + novos ? `Agora: ${v} para revisar e ${quantos(novos, "novo", "novos")}.` : `O próximo volta em ${intervalo(proximo - Date.now())}.`}</p>
      {disciplinas.some((d) => d.slug === nome) && <SeloIA />}
      <div className="acoes-linha">
        {v + novos > 0 && <Link className="botao principal" to={`/cartoes/revisar?baralho=${encodeURIComponent(nome)}`}>Revisar {quantos(v + novos, "cartão", "cartões")}</Link>}
        {exportaveis.length > 0 && <button className="botao contorno" onClick={() => baixar(`${titulo}.csv`, paraCsv(exportaveis), "text/csv")}>Exportar CSV</button>}
      </div>
      <ul className="pautado">
        {cartoes.map((c) => (
          <li key={c.id}>
            <details>
              <summary><span className="face">{c.questao ? `Questão ${c.questao}` : <Texto md={esconder(c.frente)} />}</span></summary>
              {c.questao ? <p><Link to={`/questao/${c.questao}`}>Abrir questão</Link></p> : <Verso c={c} />}
              <p className="apoio">{r[c.id] ? `Volta em ${new Date(r[c.id].proxima).toLocaleDateString("pt-BR")}` : "Ainda não visto"}</p>
              {meus.has(c.id) && <button className="botao contorno" onClick={() => confirm("Excluir este cartão?") && excluirCartao(c.id)}>Excluir</button>}
            </details>
          </li>
        ))}
      </ul>
    </>
  );
}

function Verso({ c }: { c: Cartao }) {
  return (
    <div className="verso">
      {temLacuna(c.frente) && <Texto md={revelar(c.frente)} />}
      {c.debito && c.credito && <Lancamento debito={c.debito} credito={c.credito} />}
      {c.verso && <Texto md={revelar(c.verso)} />}
    </div>
  );
}

export function Revisar() {
  useTitulo("Revisar cartões");
  const [busca] = useSearchParams(), baralho = busca.get("baralho"), tema = busca.get("tema");
  return <Revisao key={`${baralho}/${tema}`} baralho={baralho} tema={tema} />;
}

function Revisao({ baralho, tema }: { baralho: string | null; tema: string | null }) {
  const cartoes = useCartoes(), porId = useMemo(() => new Map(cartoes.map((c) => [c.id, c])), [cartoes]);
  const [naFila, setFila] = useState(() => {
    const cs = cartoes.filter((c) => (!baralho || c.baralho === baralho) && (!tema || c.tema === tema)).map((c) => c.id), r = revisoes.ler();
    return [...vencidos(r, cs, Date.now()), ...(baralho || tema ? cs.filter((id) => !r[id]).slice(0, NOVOS_POR_VEZ) : [])];
  });
  // Cartão excluído em outra aba sai da fila.
  const fila = naFila.filter((id) => porId.has(id));
  const [total] = useState(fila.length), [feitos, setFeitos] = useState(0), [errados, setErrados] = useState(0);
  const [vira, setVira] = useState(false), [letra, setLetra] = useState<Letra | null>(null);
  const [arrasto, setArrasto] = useState(0), arrastando = useRef(false), inicioX = useRef(0);
  const [daFila] = useState(() => fila.flatMap((id) => porId.get(id)?.questao ?? []));
  const { questoes, erro, tentarDeNovo } = useQuestoes(daFila);
  const c = porId.get(fila[0]), q = c?.questao ? questoes?.get(c.questao) : undefined;
  const voltar = baralho ? `/cartoes/baralho/${encodeURIComponent(baralho)}` : "/cartoes";
  const pronto = !!c && (!c.questao || !!q);
  // Os prazos ficam parados enquanto a resposta está na tela: o que o botão mostra é o que será salvo.
  const vista = useMemo(() => (vira && c ? { agora: Date.now(), prazos: previa(c.id, revisoes.ler()[c.id], Date.now()) } : null), [vira, c]);
  const face = useRef<HTMLDivElement>(null);
  const mostrar = () => { setVira(true); requestAnimationFrame(() => face.current?.focus()); };
  const tocarCartao = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    arrastando.current = true; inicioX.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); setArrasto(0);
  };
  const moverCartao = (e: React.PointerEvent<HTMLDivElement>) => { if (arrastando.current) setArrasto(e.clientX - inicioX.current); };
  const soltarCartao = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!arrastando.current) return;
    arrastando.current = false; e.currentTarget.releasePointerCapture(e.pointerId); setArrasto(0);
  };
  const responder = (n: Nota) => {
    if (!c || !vista) return;
    const nova = avaliar(c.id, revisoes.ler()[c.id], n, vista.agora), logo = nova.proxima - vista.agora < AINDA_AGORA;
    revisoes.mudar((r) => ({ ...r, [c.id]: nova }));
    const dia = chaveDia(Date.now());
    diario.mudar((d) => ({ ...d, [dia]: (d[dia] ?? 0) + 1 }));
    setFila(([, ...resto]) => (logo ? [...resto, c.id] : resto));
    if (!logo) setFeitos(feitos + 1);
    if (n === 1) setErrados(errados + 1);
    setVira(false); setLetra(null);
    requestAnimationFrame(() => face.current?.focus());
  };
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const alvo = e.target as HTMLElement;
      if (vira && /^[1-4]$/.test(e.key)) { e.preventDefault(); responder(Number(e.key) as Nota); }
      else if (!vira && e.key === " " && pronto && !alvo.closest("button, a, input")) { e.preventDefault(); mostrar(); }
    };
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  });
  if (!total) return <><h1>Nada para revisar</h1><p>Nenhum cartão vence agora.</p><p><Link to={voltar}>Ver os cartões</Link></p></>;
  if (!fila.length)
    return (
      <>
        <h1>Revisão terminada</h1>
        <p>{quantos(feitos, "cartão revisado", "cartões revisados")}{errados > 0 && `, com ${quantos(errados, "erro", "erros")} no caminho`}. Cada um volta na data certa.</p>
        <div className="acoes-linha"><Link className="botao principal" to={voltar}>Ver os cartões</Link><Link className="botao contorno" to="/inicio">Ir para o início</Link></div>
      </>
    );
  return (
    <div className="revisar">
      <p><Link to={voltar}>Sair da revisão</Link></p>
      <h1 className="so-leitor">Revisar cartões</h1>
      <p className="apoio" role="status">{feitos} de {total} feitos</p>
      <div className="progresso" aria-hidden="true"><i style={{ width: `${(100 * feitos) / total}%` }} /></div>
      {erro && !pronto ? <Falha tentar={tentarDeNovo} /> : !pronto ? <Carregando /> : (
        <>
          <div className={`cartao ${vira ? "virado" : ""} ${arrastando.current ? "arrastando" : ""}`} ref={face} tabIndex={-1}
            onPointerDown={tocarCartao} onPointerMove={moverCartao} onPointerUp={soltarCartao} onPointerCancel={soltarCartao}
            style={{ "--arrasto": `${arrasto}px` } as React.CSSProperties} key={`${c!.id}-${feitos}-${errados}`}>
            {q ? <FaceDaQuestao q={q} letra={letra} aoEscolher={setLetra} virado={vira} /> : (
              <>
                <div className="frente"><Texto md={esconder(c!.frente)} /></div>
                {c!.tipo === "lancamento" && !vira && <p className="apoio">Qual é o débito e qual é o crédito?</p>}
                {vira && <Verso c={c!} />}
              </>
            )}
          </div>
          {vista ? (
            <div className="notas" role="group" aria-label="Como foi?">
              {NOTAS.map(([n, nome]) => <button key={n} className="botao contorno" onClick={() => responder(n)}><b>{nome}</b><span className="apoio">{intervalo(vista.prazos[n] - vista.agora)}</span></button>)}
            </div>
          ) : <button className="botao principal largo" onClick={mostrar}>Mostrar resposta</button>}
          {!/^[mq]-/.test(c!.id) && <SeloIA />}
        </>
      )}
    </div>
  );
}

function FaceDaQuestao({ q, letra, aoEscolher, virado }: { q: Questao; letra: Letra | null; aoEscolher: (l: Letra) => void; virado: boolean }) {
  return (
    <>
      {q.apoio_md && <div className="enunciado apoio-texto"><Marcado md={q.apoio_md} q={q} /></div>}
      <div className="enunciado"><Marcado md={q.enunciado_md} q={q} /></div>
      <Alternativas q={q} ordem={[...LETRAS]} escolhida={letra} corrigida={virado} aoEscolher={aoEscolher} />
      {virado && <p><Link to={`/questao/${q.id}`}>Abrir questão, com anotações e normas</Link></p>}
    </>
  );
}
