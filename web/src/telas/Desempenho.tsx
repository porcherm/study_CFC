import { useState, type CSSProperties } from "react";
import { Link } from "react-router";
import { Icone, Opcoes, Razonete, useTitulo } from "../componentes/basicos.tsx";
import { Contar, Ficha } from "../componentes/vida.tsx";
import { BarraDominio } from "../componentes/estudo.tsx";
import { nomeCurto, useIndice } from "../dados/conteudo.ts";
import { useAtividade, useEstados, useResumo } from "../dados/estudo.ts";
import { useSessoes, type Sessao } from "../dados/sessoes.ts";
import { chaveDia, comoData, somarDias } from "../nucleo/dias.ts";
import type { Evento } from "../nucleo/erros.ts";
import { MINIMO_PROJECAO, projetar } from "../nucleo/dominio.ts";
import { quantos } from "./Estudar.tsx";

const data = (t: number) => new Date(t).toLocaleDateString("pt-BR");
export const duracao = (seg: number) => { const m = Math.floor(seg / 60), s = Math.round(seg % 60); return m ? `${m} min ${s} s` : `${s} s`; };
const NO_GRAFICO = 12, MINIMO = 25, TOPO = 50;

/** Uma linha só, com a nota mínima fixa. A tabela logo abaixo traz os mesmos números. */
function Evolucao({ notas }: { notas: Sessao[] }) {
  const ps = notas.slice(-NO_GRAFICO), x = (i: number) => (ps.length === 1 ? 50 : (100 * i) / (ps.length - 1)), y = (n: number) => 100 - (100 * n) / TOPO;
  return (
    <figure className="evolucao">
      <figcaption className="apoio">Nota em provas e simulados de 50 questões{notas.length > ps.length && `, as ${NO_GRAFICO} últimas`}. A linha tracejada é o mínimo para passar.</figcaption>
      <div className="quadro">
        {[TOPO, MINIMO, 0].map((n) => <span key={n} className={`marca ${n === MINIMO ? "minimo" : ""}`} style={{ top: `${y(n)}%` }}><i>{n}</i></span>)}
        <div className="area">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points={ps.map((s, i) => `${x(i)},${y(s.resultado!.nota)}`).join(" ")} /></svg>
          {ps.map((s, i) => (
            <Link key={s.id} to={`/simulado/${s.id}/resultado`} className={`ponto ${i === ps.length - 1 ? "ultimo" : ""} ${x(i) > 60 ? "a-esquerda" : ""}`} style={{ left: `${x(i)}%`, top: `${y(s.resultado!.nota)}%`, "--i": i } as CSSProperties}
              aria-label={`${s.titulo}, ${data(s.finalizadaEm!)}: ${s.resultado!.nota} de 50`}>
              <span className="dica" aria-hidden="true"><b>{s.resultado!.nota} de 50</b>{s.titulo}<br />{data(s.finalizadaEm!)}</span>
              {i === ps.length - 1 && <b className="valor" aria-hidden="true">{s.resultado!.nota}</b>}
            </Link>
          ))}
        </div>
      </div>
      <p className="eixo apoio"><span>{data(ps[0].finalizadaEm!)}</span>{ps.length > 1 && <span>{data(ps.at(-1)!.finalizadaEm!)}</span>}</p>
      <details>
        <summary>Ver em tabela</summary>
        <table className="contabil"><thead><tr><th scope="col">Data</th><th scope="col">Prova</th><th scope="col" className="num">Nota</th></tr></thead>
          <tbody>{[...notas].reverse().map((s) => <tr key={s.id}><td>{data(s.finalizadaEm!)}</td><td><Link to={`/simulado/${s.id}/resultado`}>{s.titulo}</Link></td><td className="num">{s.resultado!.nota}</td></tr>)}</tbody></table>
      </details>
    </figure>
  );
}

const SEMANAS = 13;
const nivel = (n: number) => (n === 0 ? 0 : n < 10 ? 1 : n < 25 ? 2 : 3);
function Atividade({ total }: { total: (dia: string) => number }) {
  const hoje = chaveDia(Date.now()), inicio = somarDias(hoje, -((comoData(hoje).getDay() + 6) % 7) - 7 * (SEMANAS - 1));
  const dias = Array.from({ length: 7 * SEMANAS }, (_, i) => somarDias(inicio, i)).filter((d) => d <= hoje), ativos = dias.filter((d) => total(d) > 0).length;
  return (
    <figure className="atividade">
      <figcaption>Você estudou em {quantos(ativos, "dia", "dias")} dos últimos {dias.length}.</figcaption>
      <div className="dias" aria-hidden="true">
        {dias.map((d, i) => <i key={d} style={{ "--i": i } as CSSProperties} className={`n${nivel(total(d))}`} title={`${comoData(d).toLocaleDateString("pt-BR")}: ${total(d)}`} />)}
      </div>
      <p className="apoio legenda" aria-hidden="true">Questões e cartões por dia: <i className="n0" /> nenhum <i className="n1" /> até 9 <i className="n2" /> até 24 <i className="n3" /> 25 ou mais</p>
    </figure>
  );
}

const PERIODOS = [[1, "Hoje"], [7, "7 dias"], [30, "30 dias"], [0, "Tudo"]] as const;
function Resumo({ eventos }: { eventos: readonly Evento[] }) {
  const [dias, setDias] = useState<number>(7), desde = somarDias(chaveDia(Date.now()), 1 - dias);
  const e = dias ? eventos.filter((x) => chaveDia(x.em) >= desde) : eventos, certas = e.filter((x) => x.certa).length;
  return (
    <>
      <Opcoes titulo="Período" nome="periodo" valor={dias} aoMudar={setDias} opcoes={PERIODOS} />
      <dl className="numeros" aria-live="polite">
        <div><dt>Respondidas</dt><dd><Contar n={e.length} /></dd></div>
        <div><dt>Certas</dt><dd><Contar n={certas} /></dd></div>
        <div><dt>Acerto</dt><dd>{e.length ? <><Contar n={Math.round((100 * certas) / e.length)} />%</> : "–"}</dd></div>
      </dl>
    </>
  );
}

export function Desempenho() {
  useTitulo("Desempenho");
  const { disciplinas, temas, questoes } = useIndice(), sessoes = useSessoes(), r = useResumo(), estado = useEstados(r), atividade = useAtividade();
  const feitasAntes = sessoes.filter((s) => s.resultado).sort((a, b) => b.finalizadaEm! - a.finalizadaEm!);
  if (!r.eventos.length && !feitasAntes.length)
    return (
      <>
        <h1>Desempenho</h1>
        <div className="estado"><p>Seu desempenho aparece aqui depois da primeira correção.</p><Link className="botao principal" to="/simulados/novo">Montar simulado</Link></div>
      </>
    );
  const notas = sessoes.filter((s) => s.resultado?.total === 50 && s.modo !== "erros").sort((a, b) => a.finalizadaEm! - b.finalizadaEm!);
  const disciplinaDe = new Map(questoes.map((q) => [q.id, q.disciplina])), projecao = projetar(r.eventos, disciplinas, (id) => disciplinaDe.get(id));
  const feitas = new Set(r.eventos.map((e) => e.id)).size, comTempo = r.eventos.filter((e) => e.segundos);
  const medio = comTempo.length ? comTempo.reduce((s, e) => s + e.segundos!, 0) / comTempo.length : null;
  const chutes = r.eventos.filter((e) => e.chute);
  const lados = disciplinas.map((d) => {
    const meus = temas.filter((t) => t.disciplina === d.slug), a = meus.filter((t) => ["dominado", "revisado"].includes(estado(t.slug))).length;
    return { nome: nomeCurto(d.slug), a, b: meus.length - a };
  });
  // Onde estudar rende mais: já respondido o bastante, com erro e com peso na prova.
  const fracos = temas.filter((t) => (r.porTema.get(t.slug)?.respondidas ?? 0) >= 3 && r.esperado[t.slug] < 0.7)
    .sort((a, b) => r.peso[b.slug] * (1 - r.esperado[b.slug]) - r.peso[a.slug] * (1 - r.esperado[a.slug])).slice(0, 5);
  return (
    <>
      <h1>Desempenho</h1>
      <section className="acao">
        {projecao ? (
          <>
            <h2>De {projecao.de} a {projecao.ate} pontos, se a prova fosse hoje</h2>
            <p className="apoio">Estimativa, não garantia. Usa a sua primeira resposta em {quantos(projecao.respondidas, "questão", "questões")}. O mínimo é 25.</p>
          </>
        ) : (
          <>
            <h2>{quantos(feitas, "questão respondida", "questões respondidas")}</h2>
            <p className="apoio">A estimativa de nota aparece com {MINIMO_PROJECAO} questões diferentes. {MINIMO_PROJECAO - feitas === 1 ? "Falta 1" : `Faltam ${MINIMO_PROJECAO - feitas}`}.</p>
          </>
        )}
      </section>
      <Resumo eventos={r.eventos} />
      <h2>Evolução</h2>
      {notas.length ? <Evolucao notas={notas} /> : <p>Faça uma prova ou um simulado completo, de 50 questões, para ver a evolução das notas.</p>}
      {feitasAntes.length > 0 && (
        <>
          <h2>Últimas provas e simulados</h2>
          <ul className="pautado duas">
            {feitasAntes.slice(0, 10).map((s) => (
              <li key={s.id}><Link className="registro" to={`/simulado/${s.id}/resultado`}>
                <span><b>{s.titulo}</b><span className="apoio">{data(s.finalizadaEm!)}</span></span>
                <span className="valor titulo">{s.resultado!.nota} de {s.resultado!.total}</span><Icone nome="seta" />
              </Link></li>
            ))}
          </ul>
        </>
      )}
      {fracos.length > 0 && (
        <>
          <h2>Onde estudar rende mais</h2>
          <ul className="pautado duas">{fracos.map((t) => <li key={t.slug}><Link className="registro" to={`/estudar/${t.disciplina}/${t.slug}`}><Ficha disciplina={t.disciplina} /><span><b>{t.nome}</b><BarraDominio d={r.porTema.get(t.slug)} /></span><Icone nome="seta" /></Link></li>)}</ul>
        </>
      )}
      <h2>Acerto por disciplina</h2>
      <p className="apoio">Conta a última resposta de cada questão.</p>
      <ul className="pautado duas">{disciplinas.map((d) => <li key={d.slug}><Link className="registro" to={`/estudar/${d.slug}`}><Ficha disciplina={d.slug} /><span><b>{d.nome}</b><BarraDominio d={r.porDisciplina.get(d.slug)} vazio="Sem respostas" /></span><Icone nome="seta" /></Link></li>)}</ul>
      <h2>Temas do edital</h2>
      <Razonete esquerda="Domina" direita="Falta" linhas={lados} />
      <p className="apoio">Domina: temas revisados ou dominados. <Link to="/edital">Ver o edital</Link></p>
      <h2>Ritmo</h2>
      <dl className="detalhes">
        {medio !== null && <div><dt>Tempo médio por questão</dt><dd>{duracao(medio)}</dd></div>}
        <div><dt>Tempo por questão na prova</dt><dd>{duracao(288)}</dd></div>
        {chutes.length > 0 && <div><dt>Chutes certos</dt><dd>{chutes.filter((e) => e.certa).length} de {chutes.length}</dd></div>}
      </dl>
      <h2>Dias de estudo</h2>
      <Atividade total={atividade.total} />
    </>
  );
}
