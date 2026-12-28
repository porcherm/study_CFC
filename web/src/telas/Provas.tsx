import { fonteWeb } from "../nucleo/links.ts";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { Icone, useTitulo } from "../componentes/basicos.tsx";
import { dataBR, nomeEdicao, useIndice, type Edicao } from "../dados/conteudo.ts";
import { criarSessao, useSessoes, type Sessao } from "../dados/sessoes.ts";

function situacao(sessoes: readonly Sessao[], e: Edicao) {
  const desta = sessoes.filter((s) => s.edicao === e.id && s.modo === "oficial");
  const notas = desta.flatMap((s) => (s.resultado ? [s.resultado.nota] : []));
  return { aberta: desta.find((s) => !s.finalizadaEm), melhor: notas.length ? Math.max(...notas) : null };
}

export function Provas() {
  useTitulo("Provas");
  const { edicoes } = useIndice();
  const sessoes = useSessoes();
  const feitas = edicoes.filter((e) => situacao(sessoes, e).melhor !== null).length;
  const anos = [...new Set(edicoes.map((e) => e.ano))].sort((a, b) => b - a);
  return (
    <>
      <h1>Provas</h1>
      <p className="apoio">{edicoes.length} provas, com {edicoes.reduce((s, e) => s + e.total, 0).toLocaleString("pt-BR")} questões. <Link to="/simulados/novo">Montar um simulado</Link></p>
      <div className="meta">
        <p><b>Provas feitas</b> <span>{feitas} de {edicoes.length}</span></p>
        <div className="progresso" aria-hidden="true"><i style={{ width: `${(100 * feitas) / edicoes.length}%` }} /></div>
      </div>
      {anos.map((ano) => (
        <section key={ano}>
          <h2>{ano}</h2>
          <ul className="pautado duas">
            {edicoes.filter((e) => e.ano === ano).map((e) => {
              const { aberta, melhor } = situacao(sessoes, e);
              return (
                <li key={e.id}><Link className="registro" to={`/provas/${e.id}`}>
                  <span className={`ficha titulo ${aberta ? "amarelo" : melhor !== null ? "azul" : "vazia"}`} aria-hidden="true">{e.numero}ª</span>
                  <span><b>{nomeEdicao(e)}</b><span className="apoio">{e.banca}, {dataBR(e.data_prova)}. {aberta ? "Em andamento" : melhor !== null ? "Feita" : "Não feita"}</span></span>
                  {melhor !== null && <span className="valor titulo"><span className="so-leitor">Melhor nota </span>{melhor}</span>}<Icone nome="seta" />
                </Link></li>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}

export function Prova() {
  const { edicao: id } = useParams();
  const { edicoes, questoes } = useIndice();
  const sessoes = useSessoes();
  const ir = useNavigate();
  const [real, setReal] = useState(true);
  const e = edicoes.find((x) => x.id === id);
  useTitulo(e ? nomeEdicao(e) : "Prova não encontrada");
  if (!e) return <><h1>Prova não encontrada</h1><p><Link to="/provas">Ver todas as provas</Link></p></>;
  const { aberta, melhor } = situacao(sessoes, e);
  const comecar = () => ir(`/simulado/${criarSessao({
    modo: "oficial", titulo: nomeEdicao(e), edicao: e.id, real, minutos: 240,
    ids: questoes.filter((q) => q.id.slice(0, q.id.lastIndexOf("-")) === e.id).map((q) => q.id),
  })}`);
  return (
    <>
      <p><Link to="/provas">Provas</Link></p>
      <h1>{nomeEdicao(e)}</h1>
      <p className="apoio">{e.banca}, {dataBR(e.data_prova)}{melhor !== null && `. Sua melhor nota: ${melhor} de ${e.total}`}</p>
      {aberta && (
        <section className="acao">
          <h2>Prova em andamento</h2>
          <p className="apoio">Você parou na questão {aberta.atual + 1} de {aberta.ids.length}.</p>
          <Link className="botao principal largo" to={`/simulado/${aberta.id}`}>Continuar prova</Link>
        </section>
      )}
      <fieldset className="escolhas">
        <legend>Como você quer fazer?</legend>
        <label><input type="radio" name="modo" checked={real} onChange={() => setReal(true)} /><span><b>Como na prova</b><span className="apoio">4 horas seguidas, sem pausa. A correção vem no fim.</span></span></label>
        <label><input type="radio" name="modo" checked={!real} onChange={() => setReal(false)} /><span><b>Treino</b><span className="apoio">Corrige na hora e deixa pausar o tempo.</span></span></label>
      </fieldset>
      <button className={`botao largo ${aberta ? "contorno" : "principal"}`} onClick={comecar}>{aberta ? "Começar de novo" : "Começar prova"}</button>
      <p><Link to={`/provas/${e.id}/imprimir`}>Imprimir ou salvar em PDF</Link></p>
      <h2>Sobre esta prova</h2>
      <ul className="lista">
        <li>{e.total} questões. Aprovação com {Math.ceil(e.total / 2)} pontos.</li>
        {e.anuladas > 0 && <li>{e.anuladas === 1 ? "1 questão anulada, que vale" : `${e.anuladas} questões anuladas, que valem`} ponto para todos.</li>}
        {e.a_conferir > 0 && <li>{e.a_conferir === 1 ? "1 questão pode estar desatualizada" : `${e.a_conferir} questões podem estar desatualizadas`} pelas normas atuais. O aviso aparece na correção.</li>}
        {e.gabarito_status !== "definitivo" && <li>O gabarito é o preliminar: ainda pode mudar ou foi o único publicado.</li>}
        {e.ordem_sorteada && <li>Esta prova foi feita no computador e o arquivo oficial não tem letras. A ordem das alternativas foi sorteada por nós.</li>}
        <li>Fonte: <a href={fonteWeb(e.fonte_url)}>página oficial</a> e <a href={fonteWeb(e.pdf_url)}>arquivo da prova</a>.</li>
      </ul>
    </>
  );
}
