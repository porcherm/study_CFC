import { fonteWeb } from "../nucleo/links.ts";
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router";
import { api, CONTATO, PODE_RELATAR } from "../dados/admin.ts";
import { dataBR, edicaoDaQuestao, nomeEdicao, urlRecorte, useConteudoDeEstudo, useIndice, type Comentario, type Questao } from "../dados/conteudo.ts";
import { alternar, anotar, avulsas, criarCartoesDeQuestoes, favoritos, grifos, idDoCartao, motivos, notas, proprios, topicos, type Grifo } from "../dados/estudo.ts";
import { criarSessao, historico, minutosPara, novaSemente, useSessoes } from "../dados/sessoes.ts";
import { disponiveis, parecidas, sortear } from "../nucleo/sorteio.ts";
import { ESTADOS, type Dominio, type EstadoTopico } from "../nucleo/dominio.ts";
import type { Lado } from "../nucleo/cartoes.ts";
import { MOTIVOS } from "../nucleo/erros.ts";
import { LETRAS, type Letra } from "../nucleo/tipos.ts";
import { Icone, Janela } from "./basicos.tsx";
import { Marcado } from "./QuestaoTexto.tsx";

const VAZIA = { tabelas: [], figuras: [] };
export const Texto = ({ md }: { md: string }) => <Marcado md={md} q={VAZIA} />;
export const SeloIA = () => <p className="selo">Texto gerado por IA, não oficial. Ainda não revisado por uma pessoa.</p>;

export const porcento = (d: Dominio | undefined) => (d?.respondidas ? Math.round((100 * d.certas) / d.respondidas) : null);
/** Sem respostas não há barra: uma lista de barras vazias não informa nada. */
export function BarraDominio({ d, vazio }: { d: Dominio | undefined; vazio?: string }) {
  const p = porcento(d);
  if (p === null) return vazio ? <span className="apoio">{vazio}</span> : null;
  return (
    <span className="dominio">
      <span className="trilho" aria-hidden="true"><i style={{ width: `${p}%` }} /></span>
      <span className="apoio">{p}% de {d!.respondidas}</span>
    </span>
  );
}

import { caderno, registrar, idGrifo } from "../dados/caderno.ts";
export function Anotacao({ alvo }: { alvo: string }) {
  const texto = notas.usar()[alvo] ?? "", dados=caderno.usar(), anterior=useRef(texto);
  if(dados[alvo]?.lixo) return <button className="botao" onClick={()=>caderno.mudar(m=>({...m,[alvo]:{...m[alvo],lixo:false}}))}>Restaurar anotação</button>;
  return <><label className="campo">Anotações<textarea rows={3} onFocus={()=>{anterior.current=texto}} onBlur={()=>{if(anterior.current!==texto) registrar(alvo,anterior.current)}} value={texto} onChange={(e) => anotar(alvo, e.target.value)} /></label><Link to={`/caderno?id=${encodeURIComponent(alvo)}`}>Abrir no caderno</Link></>;
}

export function Favoritar({ id }: { id: string }) {
  const sim = id in favoritos.usar();
  return <button className="botao contorno" aria-pressed={sim} onClick={() => alternar(id)}><Icone nome="favorito" />{sim ? "Favorita" : "Favoritar"}</button>;
}

export function Normas({ nomes }: { nomes: readonly string[] }) {
  const { normas } = useConteudoDeEstudo().normas;
  return nomes.map((n, i) => {
    // "NBC TG 16 (R2)" e "NBC TG 16" são a mesma norma.
    const x = normas.find((k) => k.nome === n.replace(/\s*\(R\d+\)$/, ""));
    return <span key={n}>{i > 0 && ", "}{x ? <a href={fonteWeb(x.url)}>{n}</a> : n}</span>;
  });
}

/** A letra mostrada é a da tela: no simulado, as alternativas mudam de ordem. */
function Comentada({ c, gabarito, ordem }: { c: Comentario; gabarito: Letra; ordem: readonly Letra[] }) {
  return (
    <div className="comentario">
      <h2>Comentário</h2>
      <p className="selo">Comentário gerado por IA, não oficial. {c.revisado ? `Revisado por uma pessoa em ${dataBR(c.revisado)}.` : "Ainda não revisado por uma pessoa."}</p>
      <p><b>Por que a {LETRAS[ordem.indexOf(gabarito)]} está certa.</b> {c.certa}</p>
      {c.conta && <p><b>Conta.</b> {c.conta}</p>}
      <h3>Por que as outras estão erradas</h3>
      <ul>{ordem.map((l, i) => c.erradas[l] && <li key={l}><b>{LETRAS[i]}</b><span>{c.erradas[l]}</span></li>)}</ul>
      {c.norma && <p><b>Norma.</b> <Suspense fallback={c.norma}>{c.norma.split("; ").map((n, i) => {
        const nome = n.split(",", 1)[0];
        return <span key={n}>{i > 0 && "; "}<Normas nomes={[nome]} />{n.slice(nome.length)}</span>;
      })}</Suspense></p>}
    </div>
  );
}

/** Tudo o que aparece depois de corrigir a questão. */
export function SobreQuestao({ q, errou, treinar, ordem = LETRAS, children }: { q: Questao; errou: boolean; /** Oferece parecidas. No meio de um simulado, tiraria a pessoa dele. */ treinar?: boolean; ordem?: readonly Letra[]; children?: ReactNode }) {
  const { edicoes, temas } = useIndice();
  const [original, setOriginal] = useState(false), [relato, setRelato] = useState(false);
  const motivo = motivos.usar()[q.id], temCartao = proprios.usar().lista.some((c) => c.id === idDoCartao(q.id));
  const edicao = edicoes.find((e) => e.id === edicaoDaQuestao(q.id))!, tema = temas.find((t) => t.slug === q.tema);
  return (
    <section className="correcao" aria-label="Sobre a questão">
      {children}
      {q.anulada && <p className="faixa">Questão anulada pela banca. Vale ponto para todos.</p>}
      {q.vigencia !== "vigente" && <p className="faixa"><Icone nome="aviso" /><span><b>{q.vigencia === "desatualizada" ? "Questão desatualizada." : "Pode estar desatualizada."}</b> {q.vigencia_motivo}</span></p>}
      {q.comentario && <Comentada c={q.comentario} gabarito={q.gabarito!} ordem={ordem} />}
      {q.revisar_comentario && <p className="apoio">O comentário desta questão está em revisão.</p>}
      {errou && (
        <fieldset className="segmentos quatro">
          <legend>Por que você errou?</legend>
          <div>{MOTIVOS.map(([v, t]) => <label key={v}><input type="radio" name={`motivo-${q.id}`} checked={motivo === v} onChange={() => motivos.mudar((m) => ({ ...m, [q.id]: v }))} />{t}</label>)}</div>
        </fieldset>
      )}
      {errou && treinar && <Parecidas erradas={[q.id]} limite={5} />}
      <div className="acoes-linha">
        <button className="botao contorno" disabled={temCartao || q.anulada} onClick={() => criarCartoesDeQuestoes([q.id], () => q.tema)}><Icone nome="cartoes" />{temCartao ? "Cartão criado" : "Criar cartão"}</button>
        <Favoritar id={q.id} />
        <button className="botao contorno" onClick={() => setOriginal(true)}>Ver original</button>
        {PODE_RELATAR && <button className="botao contorno" onClick={() => setRelato(true)}>Reportar problema</button>}
      </div>
      <Anotacao alvo={`q:${q.id}`} />
      {tema && <p>Tema: <Link to={`/estudar/${q.disciplina}/${q.tema}`}>{tema.nome}</Link></p>}
      {q.normas.length > 0 && <p className="apoio">Normas citadas: <Normas nomes={q.normas} />.</p>}
      <p className="apoio">Questão {q.numero} da {nomeEdicao(edicao)}, {edicao.banca}. <a href={fonteWeb(edicao.pdf_url)}>Prova oficial</a></p>
      <Janela titulo="Questão original" aberta={original} aoFechar={() => setOriginal(false)}><Original q={q} /></Janela>
      <Janela titulo="Reportar problema" descricao="Conte o que está errado: texto, gabarito, comentário ou classificação." aberta={relato} aoFechar={() => setRelato(false)}><Relatar id={q.id} /></Janela>
    </section>
  );
}

function Relatar({ id }: { id: string }) {
  const [texto, setTexto] = useState(""), [recado, setRecado] = useState("");
  const enviar = async () => {
    if (!import.meta.env.DEV) { location.href = `mailto:${CONTATO}?subject=${encodeURIComponent(`Problema na questão ${id}`)}&body=${encodeURIComponent(texto)}`; return setRecado("Termine o envio no seu aplicativo de e-mail."); }
    try { await api("relatar", { questao: id, texto }); setTexto(""); setRecado("Relato registrado. Obrigado."); } catch (e) { setRecado((e as Error).message); }
  };
  return (
    <>
      <label className="campo">O que está errado<textarea rows={4} maxLength={2000} value={texto} onChange={(e) => setTexto(e.target.value)} /></label>
      <div className="acoes-linha"><button className="botao principal" disabled={!texto.trim()} onClick={enviar}>{import.meta.env.DEV ? "Enviar" : "Enviar por e-mail"}</button></div>
      <p role="status">{recado}</p>
    </>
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

/* Marca-texto. Usa a API de destaque do navegador: não mexe no texto da questão. */
const pintados = new Map<string, {r:Range;cor:number}[]>();
const temDestaque = typeof CSS !== "undefined" && "highlights" in CSS;
function pintar(chave: string, ranges: {r:Range;cor:number}[]) {
  if (ranges.length) pintados.set(chave, ranges); else pintados.delete(chave);
  if (temDestaque) for(let i=0;i<5;i++) CSS.highlights.set("grifo"+(i||""), new Highlight(...[...pintados.values()].flat().filter(x=>x.cor===i).map(x=>x.r)));
}
function trecho(raiz: Node, ini: number, fim: number): Range | null {
  const r = document.createRange(), nos = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
  let pos = 0, comecou = false;
  for (let n = nos.nextNode(); n; n = nos.nextNode()) {
    const t = n.textContent!.length;
    if (!comecou && ini < pos + t) { r.setStart(n, ini - pos); comecou = true; }
    if (comecou && fim <= pos + t) { r.setEnd(n, fim - pos); return r; }
    pos += t;
  }
  return null;
}
const NENHUM: Grifo[] = [];

export function Grifavel({ questao, campo, className, children }: { questao: string; campo: string; className: string; children: ReactNode }) {
  const raiz = useRef<HTMLDivElement>(null);
  const [selecao, setSelecao] = useState<{ ini: number; texto: string } | null>(null);
  const dados=caderno.usar(), lista = grifos.usar()[questao] ?? NENHUM, meus = lista.filter((g) => g.campo === campo && !dados[idGrifo(questao,g)]?.lixo);
  const chave = `${questao}/${campo}`;

  useLayoutEffect(() => {
    const el = raiz.current!;
    const aplicar = () => pintar(chave, meus.flatMap((g) => {
      const r = trecho(el, g.ini, g.ini + g.texto.length);
      return r && r.toString() === g.texto ? [{r,cor:g.cor??0}] : [];
    }));
    aplicar();
    // A fórmula chega depois e muda a contagem de letras.
    const vigia = new MutationObserver(aplicar);
    vigia.observe(el, { childList: true, subtree: true });
    return () => { vigia.disconnect(); pintar(chave, []); };
  });

  useEffect(() => {
    if (!temDestaque) return;
    const ver = () => {
      const s = getSelection(), r = s?.rangeCount && !s.isCollapsed ? s.getRangeAt(0) : null;
      if (!r || !raiz.current!.contains(r.commonAncestorContainer) || !r.toString().trim()) return setSelecao(null);
      const antes = document.createRange();
      antes.selectNodeContents(raiz.current!); antes.setEnd(r.startContainer, r.startOffset);
      setSelecao({ ini: antes.toString().length, texto: r.toString() });
    };
    document.addEventListener("selectionchange", ver);
    return () => document.removeEventListener("selectionchange", ver);
  }, []);

  const toca = (g: Grifo) => !!selecao && g.campo === campo && g.ini < selecao.ini + selecao.texto.length && selecao.ini < g.ini + g.texto.length;
  const grifado = meus.some(toca);
  const aplicar = () => {
    const novo={campo,...selecao!};
    const afetados=grifado?meus.filter(toca):[novo];
    caderno.mudar(m=>{
      const copia={...m};
      for(const g of afetados){const id=idGrifo(questao,g);copia[id]={...m[id],lixo:grifado,em:Date.now()}}
      return copia;
    });
    if(!grifado&&!lista.some(g=>idGrifo(questao,g)===idGrifo(questao,novo))) grifos.mudar(t=>({...t,[questao]:[...lista,novo]}));
    getSelection()?.removeAllRanges();
  };
  return (
    <>
      <div ref={raiz} className={className}>{children}</div>
      {selecao && <button className="botao principal grifar" onPointerDown={(e) => e.preventDefault()} onClick={aplicar}>{grifado ? "Tirar grifo" : "Grifar"}</button>}
    </>
  );
}

/** Outras questões de prova dos mesmos temas das erradas. As de simulados abertos ficam por último, para não adiantar a resposta. */
export function useParecidas(erradas: readonly string[], limite = 10) {
  const { questoes } = useIndice(), sessoes = useSessoes(), { lista } = avulsas.usar(), ir = useNavigate(), chave = erradas.join();
  const ids = useMemo(() => parecidas(questoes, chave ? chave.split(",") : [], new Set([...historico(sessoes, lista).vistas, ...sessoes.flatMap((s) => (s.finalizadaEm ? [] : s.ids))]), limite), [questoes, sessoes, lista, chave, limite]);
  return { quantas: ids.length, treinar: () => ir(`/simulado/${criarSessao({ modo: "trilha", titulo: "Questões parecidas", real: false, minutos: minutosPara(ids.length), ids })}`) };
}
export function Parecidas({ erradas, limite }: { erradas: readonly string[]; limite?: number }) {
  const { quantas, treinar } = useParecidas(erradas, limite), um = quantas === 1;
  if (!quantas) return null;
  return (
    <section className="acao">
      <h2>Treine com questões parecidas</h2>
      <p className="apoio">{um ? "É outra questão" : `São outras ${quantas} questões`} de prova {erradas.length > 1 ? "sobre os temas que você errou" : "sobre o mesmo tema"}.</p>
      <button className="botao contorno" onClick={treinar}>Treinar {um ? "1 parecida" : `${quantas} parecidas`}</button>
    </section>
  );
}

/** Treino curto de um tema, começando pelas questões que a pessoa ainda não viu. */
export function usePraticar() {
  const { questoes, disciplinas } = useIndice(), sessoes = useSessoes(), { lista } = avulsas.usar(), ir = useNavigate();
  return {
    quantas: (tema: string) => Math.min(5, disponiveis(questoes, { temas: [tema] }).length),
    praticar(tema: string, titulo: string) {
      const pedido = { semente: novaSemente(), quantidade: 5, temas: [tema], evitar: [...historico(sessoes, lista).vistas] };
      const { ids } = sortear(questoes, disciplinas, pedido);
      ir(`/simulado/${criarSessao({ modo: "trilha", titulo, real: false, minutos: minutosPara(ids.length), ids, pedido })}`);
    },
  };
}

export function SeletorEstado({ tema, nome, estado }: { tema: string; nome: string; estado: EstadoTopico }) {
  return (
    <select className={`estado-tema ${estado}`} aria-label={`Estado de ${nome}`} value={estado}
      onChange={(e) => topicos.mudar((t) => ({ ...t, estado: { ...t.estado, [tema]: e.target.value as EstadoTopico } }))}>
      {ESTADOS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
    </select>
  );
}

/** Débito e crédito nos dois lados do T. */
export function Lancamento({ debito, credito }: { debito: Lado; credito: Lado }) {
  const linhas = Math.max(debito.length, credito.length);
  const celula = (l?: [string, string]) => <td>{l && <><span>{l[0]}</span> <b>{l[1]}</b></>}</td>;
  return (
    <table className="razonete lancamento">
      <caption className="so-leitor">Débito e crédito</caption>
      <thead><tr><th scope="col">Débito</th><th scope="col">Crédito</th></tr></thead>
      <tbody>{Array.from({ length: linhas }, (_, i) => <tr key={i}>{celula(debito[i])}{celula(credito[i])}</tr>)}</tbody>
    </table>
  );
}
