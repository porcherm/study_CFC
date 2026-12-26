import { useEffect, useMemo } from "react";
import { Link, useParams } from "react-router";
import { Carregando, Falha, useTitulo } from "../componentes/basicos.tsx";
import { Marcado } from "../componentes/QuestaoTexto.tsx";
import { edicaoDaQuestao, nomeEdicao, useIndice, useQuestoes, type Questao } from "../dados/conteudo.ts";
import { ordemDe, useSessao } from "../dados/sessoes.ts";
import { LETRAS, type Letra } from "../nucleo/tipos.ts";

/** Prova oficial, na ordem da banca. */
export function ImprimirProva() {
  const { edicao = "" } = useParams(), { edicoes, questoes } = useIndice(), e = edicoes.find((x) => x.id === edicao);
  const ids = useMemo(() => questoes.filter((q) => edicaoDaQuestao(q.id) === edicao).map((q) => q.id), [questoes, edicao]);
  return e ? <Folhas titulo={nomeEdicao(e)} ids={ids} ordem={() => LETRAS} voltar={`/provas/${edicao}`} /> : <Nada />;
}
/** Simulado já corrigido, com as alternativas na ordem em que apareceram. */
export function ImprimirSimulado() {
  const { id = "" } = useParams(), s = useSessao(id);
  return s?.resultado ? <Folhas titulo={s.titulo} ids={s.ids} ordem={(q) => ordemDe(s, q)} voltar={`/simulado/${id}/resultado`} /> : <Nada />;
}
const Nada = () => <><h1>Nada para imprimir</h1><p><Link to="/provas">Ver as provas</Link></p></>;

function Folhas({ titulo, ids, ordem, voltar }: { titulo: string; ids: readonly string[]; ordem: (q: Questao) => readonly Letra[]; voltar: string }) {
  useTitulo(titulo);
  const { edicoes } = useIndice(), { questoes, erro, tentarDeNovo } = useQuestoes(ids);
  // No papel, sempre o tema claro.
  useEffect(() => {
    const raiz = document.documentElement;
    let tema: string | undefined;
    const antes = () => { tema = raiz.dataset.tema; raiz.dataset.tema = "claro"; }, depois = () => { raiz.dataset.tema = tema; };
    addEventListener("beforeprint", antes); addEventListener("afterprint", depois);
    return () => { removeEventListener("beforeprint", antes); removeEventListener("afterprint", depois); };
  }, []);
  if (erro) return <Falha tentar={tentarDeNovo} />;
  if (!questoes) return <Carregando />;
  const lista = ids.map((i) => questoes.get(i)!), provas = edicoes.filter((e) => ids.some((i) => edicaoDaQuestao(i) === e.id));
  const letra = (q: Questao) => (q.anulada ? "Anulada" : LETRAS[ordem(q).indexOf(q.gabarito!)]);
  return (
    <div className="impresso">
      <div className="so-tela">
        <p><Link to={voltar}>Voltar</Link></p>
        <p>São as questões, a folha de respostas e o gabarito, cada parte em página nova. Para guardar em PDF, escolha "Salvar como PDF" no lugar da impressora.</p>
        <button className="botao principal" onClick={() => window.print()}>Imprimir ou salvar em PDF</button>
      </div>
      <h1>{titulo}</h1>
      <p className="apoio">{lista.length} questões. Site independente, sem vínculo com o CFC, os CRCs ou a FGV. Fonte: {provas.map((e) => `${nomeEdicao(e)} (${e.banca})`).join("; ")}.</p>
      {lista.map((q, i) => (
        <section key={q.id} className="questao-impressa">
          <h2>Questão {i + 1}</h2>
          {q.apoio_md && <Marcado md={q.apoio_md} q={q} />}
          <Marcado md={q.enunciado_md} q={q} />
          <ol className="opcoes">{ordem(q).map((l, k) => <li key={l}><b>{LETRAS[k]}</b><div><Marcado md={q.alternativas[l]} q={q} /></div></li>)}</ol>
        </section>
      ))}
      <section className="folha-nova">
        <h2>Folha de respostas</h2>
        <p className="apoio">{titulo}. Nome: ______________________________ Data: ____/____/______</p>
        <ol className="respostas">{lista.map((q, i) => <li key={q.id}><b>{i + 1}</b>{LETRAS.map((l) => <span key={l} className="letra">{l}</span>)}</li>)}</ol>
      </section>
      <section className="folha-nova">
        <h2>Gabarito</h2>
        <p className="apoio">{titulo}. {provas.some((e) => e.gabarito_status !== "definitivo") && "Há gabarito preliminar, que pode mudar. "}Questão anulada vale ponto para todos.</p>
        <ol className="respostas">{lista.map((q, i) => <li key={q.id}><b>{i + 1}</b><span>{letra(q)}</span></li>)}</ol>
      </section>
    </div>
  );
}
