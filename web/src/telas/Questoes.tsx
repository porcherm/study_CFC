import { useSuspenseQuery } from "@tanstack/react-query";
import { useDeferredValue, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { Alternativas } from "../componentes/Alternativas.tsx";
import { Falha, Icone, useTitulo } from "../componentes/basicos.tsx";
import { Grifavel, SobreQuestao } from "../componentes/estudo.tsx";
import { Marcado } from "../componentes/QuestaoTexto.tsx";
import { normalizar, procurar, semMarcas, textoDaQuestao } from "../dados/busca.ts";
import { consultaProva, edicaoDaQuestao, nomeEdicao, useIndice, useQuestoes } from "../dados/conteudo.ts";
import { useNotasAtivas } from "../dados/caderno.ts";
import { avulsas, favoritos } from "../dados/estudo.ts";
import { LETRAS, type Letra } from "../nucleo/tipos.ts";
import { quantos } from "./Estudar.tsx";

const POR_VEZ = 20;
const NENHUMA: string[] = [];

export function Questoes() {
  useTitulo("Buscar questões");
  const { questoes, disciplinas, temas, edicoes } = useIndice(), favoritas = favoritos.usar(), anotadas = useNotasAtivas();
  const [url, setUrl] = useSearchParams(), v = (k: string) => url.get(k) ?? "";
  // Os filtros ficam no endereço: voltar de uma questão traz a mesma lista.
  const mudar = (novo: Record<string, string>) => setUrl((u) => { for (const [k, x] of Object.entries(novo)) { if (x) u.set(k, x); else u.delete(k); } return u; }, { replace: true });
  const [texto, setTexto] = useState(v("busca")), palavra = useDeferredValue(texto.trim()), busca = palavra.length >= 3 ? palavra : "";
  const [limite, setLimite] = useState(POR_VEZ), tema = temas.find((t) => t.slug === v("tema")), disciplina = tema?.disciplina ?? v("disciplina");

  const filtradas = useMemo(() => questoes.filter((q) => q.status === "valida" && (!disciplina || q.disciplina === disciplina) && (!tema || q.tema === tema.slug) &&
    (!v("banca") || q.banca === v("banca")) && (v("so") !== "favoritas" || q.id in favoritas) && (v("so") !== "anotadas" || `q:${q.id}` in anotadas)), [questoes, url, favoritas, anotadas]);
  // A busca por palavra precisa do texto de todas; sem ela, só o das que estão na tela.
  const paraLer = useMemo(() => (busca ? filtradas.map((q) => q.id) : filtradas.slice(0, limite).map((q) => q.id)), [busca, filtradas, limite]);
  const { questoes: textos, erro, tentarDeNovo } = useQuestoes(paraLer.length ? paraLer : NENHUMA);
  const indice = useMemo(() => (busca && textos ? new Map(paraLer.flatMap((id) => { const q = textos.get(id); return q ? [[id, normalizar(`${textoDaQuestao(q)} ${anotadas[`q:${id}`] ?? ""}`)]] as const : []; })) : null), [!busca, textos, paraLer, anotadas]);
  const achadas = useMemo(() => { if (!busca) return filtradas; const acha = procurar(busca); return indice ? filtradas.filter((q) => acha(indice.get(q.id) ?? "")) : []; }, [busca, filtradas, indice]);
  const lendo = !!busca && !textos;
  return (
    <>
      <p><Link to="/estudar">Estudar</Link></p>
      <h1>Buscar questões</h1>
      <form role="search" onSubmit={(e) => e.preventDefault()}>
        <label className="campo">Palavra na questão ou na sua anotação<input type="search" value={texto} onChange={(e) => { setTexto(e.target.value); mudar({ busca: e.target.value.trim() }); setLimite(POR_VEZ); }} /></label>
        <div className="filtros">
          <label className="campo">Disciplina<select value={disciplina} onChange={(e) => mudar({ disciplina: e.target.value, tema: "" })}><option value="">Todas</option>{disciplinas.map((d) => <option key={d.slug} value={d.slug}>{d.nome}</option>)}</select></label>
          <label className="campo">Tema<select value={tema?.slug ?? ""} onChange={(e) => mudar({ tema: e.target.value })}><option value="">Todos</option>{temas.filter((t) => !disciplina || t.disciplina === disciplina).map((t) => <option key={t.slug} value={t.slug}>{t.nome}</option>)}</select></label>
          <label className="campo">Banca<select value={v("banca")} onChange={(e) => mudar({ banca: e.target.value })}><option value="">Todas</option>{["FGV", "Consulplan", "FBC"].map((b) => <option key={b}>{b}</option>)}</select></label>
          <label className="campo">Mostrar<select value={v("so")} onChange={(e) => mudar({ so: e.target.value })}><option value="">Todas</option><option value="favoritas">Só favoritas</option><option value="anotadas">Só com anotação</option></select></label>
        </div>
      </form>
      {erro ? <Falha tentar={tentarDeNovo} /> : (
        <>
          <p role="status" className="contador">{lendo ? "Procurando…" : achadas.length ? quantos(achadas.length, "questão", "questões") + "." : v("so") === "favoritas" && !Object.keys(favoritas).length ? "Você ainda não marcou nenhuma favorita. O botão aparece depois da correção." : "Nenhuma questão encontrada. Tire um filtro ou mude a palavra."}</p>
          <ul className="pautado">
            {achadas.slice(0, limite).map((q) => {
              const e = edicoes.find((x) => x.id === edicaoDaQuestao(q.id))!, t = textos?.get(q.id);
              return (
                <li key={q.id}><Link className="registro" to={`/questao/${q.id}`}>
                  <span><b className="resumo">{t ? semMarcas(t.enunciado_md) : "Carregando…"}</b>
                    <span className="apoio">{temas.find((x) => x.slug === q.tema)?.nome}. {nomeEdicao(e)}, {q.banca}{q.anulada && ". Anulada"}{q.vigencia !== "vigente" && ". Pode estar desatualizada"}</span></span>
                  {q.id in favoritas && <span className="verde"><Icone nome="favorito" /><span className="so-leitor">Favorita</span></span>}<Icone nome="seta" />
                </Link></li>
              );
            })}
          </ul>
          {achadas.length > limite && <button className="botao contorno largo mais" onClick={() => setLimite(limite + POR_VEZ)}>Mostrar mais {Math.min(POR_VEZ, achadas.length - limite)}</button>}
        </>
      )}
    </>
  );
}

export function QuestaoUnica() {
  const { id = "" } = useParams(), { questoes } = useIndice();
  if (!questoes.some((q) => q.id === id && q.status === "valida")) return <><h1>Questão não encontrada</h1><p><Link to="/questoes">Buscar questões</Link></p></>;
  return <Aberta key={id} id={id} />;
}

function Aberta({ id }: { id: string }) {
  const { edicoes, temas } = useIndice(), q = useSuspenseQuery(consultaProva(edicaoDaQuestao(id))).data.find((x) => x.id === id)!;
  const [letra, setLetra] = useState<Letra | null>(null), [corrigida, setCorrigida] = useState(false), [desde] = useState(Date.now);
  const e = edicoes.find((x) => x.id === edicaoDaQuestao(id))!;
  useTitulo(`Questão ${q.numero}, ${nomeEdicao(e)}`);
  const conferir = () => {
    if (!q.anulada) avulsas.mudar(({ lista }) => ({ lista: [...lista, { id, em: Date.now(), certa: letra === q.gabarito, segundos: Math.min(900, Math.round((Date.now() - desde) / 1000)) }] }));
    setCorrigida(true);
  };
  return (
    <>
      <p><Link to={`/estudar/${q.disciplina}/${q.tema}`}>{temas.find((t) => t.slug === q.tema)?.nome}</Link></p>
      <h1>Questão {q.numero}</h1>
      <p className="apoio">{nomeEdicao(e)}, {e.banca}</p>
      {q.apoio_md && <Grifavel questao={id} campo="apoio" className="enunciado apoio-texto"><Marcado md={q.apoio_md} q={q} /></Grifavel>}
      <Grifavel questao={id} campo="enunciado" className="enunciado"><Marcado md={q.enunciado_md} q={q} /></Grifavel>
      <Alternativas q={q} ordem={[...LETRAS]} escolhida={letra} corrigida={corrigida} aoEscolher={setLetra} />
      {corrigida ? <SobreQuestao q={q} treinar errou={!q.anulada && letra !== q.gabarito} />
        : <div className="acoes-linha"><button className="botao principal" disabled={!letra} onClick={conferir}>Conferir</button></div>}
    </>
  );
}
