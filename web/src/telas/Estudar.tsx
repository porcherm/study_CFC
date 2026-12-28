import { useState } from "react";
import { Link, useParams } from "react-router";
import { Icone, useTitulo } from "../componentes/basicos.tsx";
import { Contar, Ficha } from "../componentes/vida.tsx";
import { Anotacao, BarraDominio, Normas, SeletorEstado, SeloIA, Texto, usePraticar } from "../componentes/estudo.tsx";
import { useConteudoDeEstudo, useIndice } from "../dados/conteudo.ts";
import { procurar } from "../dados/busca.ts";
import { useNotasAtivas } from "../dados/caderno.ts";
import { topicos, useCartoes, useEstados, useResumo } from "../dados/estudo.ts";
import { ESTADOS } from "../nucleo/dominio.ts";

export const quantos = (n: number, um: string, varios: string) => `${n.toLocaleString("pt-BR")} ${n === 1 ? um : varios}`;
const ATALHOS = [
  ["/plano", "agenda", "Plano de estudos", "O que estudar em cada dia até a prova"], ["/edital", "edital", "Edital", "Todos os tópicos e o que já foi visto"],
  ["/erros", "caderno", "Caderno de erros", "O que você errou, para refazer na data certa"], ["/desafios", "desafio", "Desafios da semana", "Uma meta de questões, de segunda a domingo"], ["/treino", "razonete", "Treino prático", "Razonetes, lançamentos, estoques e outros"], ["/questoes", "busca", "Buscar questões", "Por palavra, tema, favoritas ou anotadas"],
  ["/biblioteca", "biblioteca", "Biblioteca", "Fórmulas, glossário e normas"], ["/carteirinha", "carteira", "Do exame à carteirinha", "O que fazer depois de passar"],
] as const;

export function Estudar() {
  useTitulo("Estudar");
  const { disciplinas, temas } = useIndice(), r = useResumo(), estado = useEstados(r), minhas = useNotasAtivas();
  const [busca, setBusca] = useState(""), acha = procurar(busca), achados = busca.trim() ? temas.filter((t) => acha(`${t.nome} ${minhas[`t:${t.slug}`] ?? ""}`)) : [];
  return (
    <>
      <h1>Estudar</h1>
      <label className="campo">Buscar tema ou anotação<input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} /></label>
      {busca.trim() && (
        <>
          <p role="status" className="contador apoio">{achados.length ? quantos(achados.length, "tema", "temas") : "Nenhum tema encontrado. Tente outra palavra."}</p>
          <ul className="pautado">{achados.map((t) => <li key={t.slug}><Link className="registro" to={`/estudar/${t.disciplina}/${t.slug}`}><span><b>{t.nome}</b><span className="apoio">{disciplinas.find((d) => d.slug === t.disciplina)!.nome}</span></span><Icone nome="seta" /></Link></li>)}</ul>
          <h2>Tudo</h2>
        </>
      )}
      <ul className="atalhos">
        {ATALHOS.map(([para, icone, nome, sobre]) => (
          <li key={para}><Link to={para}><Icone nome={icone} /><span><b>{nome}</b><span className="apoio">{sobre}</span></span></Link></li>
        ))}
      </ul>
      <h2>Disciplinas</h2>
      <ul className="pautado duas">
        {disciplinas.map((d) => {
          const meus = temas.filter((t) => t.disciplina === d.slug), vistos = meus.filter((t) => estado(t.slug) !== "nao_visto").length;
          return (
            <li key={d.slug}><Link className="registro" to={`/estudar/${d.slug}`}>
              <Ficha disciplina={d.slug} /><span><b>{d.nome}</b><span className="apoio">{d.peso_simulado} na prova, {vistos} de {meus.length} temas vistos</span><BarraDominio d={r.porDisciplina.get(d.slug)} /></span>
              <Icone nome="seta" />
            </Link></li>
          );
        })}
      </ul>
    </>
  );
}

export function Trilha() {
  const { disciplina = "" } = useParams(), { disciplinas, temas } = useIndice(), r = useResumo(), estado = useEstados(r);
  const d = disciplinas.find((x) => x.slug === disciplina);
  useTitulo(d?.nome ?? "Disciplina não encontrada");
  if (!d) return <><h1>Disciplina não encontrada</h1><p><Link to="/estudar">Ver todas</Link></p></>;
  const meus = temas.filter((t) => t.disciplina === d.slug), aqui = meus.find((t) => estado(t.slug) === "nao_visto");
  return (
    <>
      <p><Link to="/estudar">Estudar</Link></p>
      <h1>{d.nome}</h1>
      <p className="apoio">{quantos(d.peso_simulado, "questão", "questões")} em cada prova. Os temas seguem a ordem do edital.</p>
      <ol className="caminho">
        {meus.map((t, i) => (
          <li key={t.slug} className={`${estado(t.slug)} ${t === aqui ? "aqui" : ""}`}><Link className="registro" to={`/estudar/${d.slug}/${t.slug}`}>
            <span className="no" aria-hidden="true">{["dominado", "revisado"].includes(estado(t.slug)) ? <Icone nome="certo" /> : i + 1}</span>
            <span>{t === aqui && <span className="aqui-texto">{i ? "Continue aqui" : "Comece aqui"}</span>}<b>{t.nome}</b><span className="apoio">{ESTADOS.find(([e]) => e === estado(t.slug))![1]}. {t.aula ? "Com aula" : "Só questões"}</span><BarraDominio d={r.porTema.get(t.slug)} /></span>
            <Icone nome="seta" />
          </Link></li>
        ))}
      </ol>
    </>
  );
}

export function Tema() {
  const { disciplina = "", tema = "" } = useParams(), { disciplinas, temas } = useIndice(), { aulas, edital } = useConteudoDeEstudo();
  const r = useResumo(), estado = useEstados(r), { lidas } = topicos.usar(), cartoes = useCartoes(), { quantas, praticar } = usePraticar();
  const t = temas.find((x) => x.slug === tema && x.disciplina === disciplina), aula = aulas[tema];
  useTitulo(t?.nome ?? "Tema não encontrado");
  if (!t) return <><h1>Tema não encontrado</h1><p><Link to="/estudar">Ver todos</Link></p></>;
  const lista = temas.filter((x) => x.disciplina === disciplina), seguinte = lista[lista.indexOf(t) + 1];
  const n = quantas(tema), meus = cartoes.filter((c) => c.tema === tema).length, lida = tema in lidas;
  return (
    <>
      <p><Link to={`/estudar/${disciplina}`}>{disciplinas.find((d) => d.slug === disciplina)!.nome}</Link></p>
      <h1>{t.nome}</h1>
      <div className="tema-topo">
        <SeletorEstado tema={tema} nome={t.nome} estado={estado(tema)} />
        <BarraDominio d={r.porTema.get(tema)} />
      </div>
      {aula ? (
        <>
          <SeloIA />
          <article className="aula"><Texto md={aula.texto_md} /></article>
          {aula.exemplo_md && <section className="aula exemplo"><h2>Exemplo resolvido</h2><Texto md={aula.exemplo_md} /></section>}
          {aula.fontes.length > 0 && <p className="apoio">Para conferir: <Normas nomes={aula.fontes} />.</p>}
          <button className="botao contorno" aria-pressed={lida} onClick={() => topicos.mudar((x) => {
            const { [tema]: _, ...resto } = x.lidas;
            return { ...x, lidas: lida ? resto : { ...x.lidas, [tema]: Date.now() } };
          })}>{lida && <Icone nome="certo" />}{lida ? "Aula lida" : "Marcar aula como lida"}</button>
        </>
      ) : <p className="faixa">Ainda não há aula deste tema. Dá para estudar pelas questões e pelo texto do edital.</p>}
      <h2>Praticar</h2>
      <div className="acoes-linha">
        {n > 0 && <button className="botao principal" onClick={() => praticar(tema, t.nome)}>Praticar {quantos(n, "questão", "questões")}</button>}
        {meus > 0 && <Link className="botao contorno" to={`/cartoes/revisar?tema=${tema}`}>Revisar {quantos(meus, "cartão", "cartões")}</Link>}
        <Link className="botao contorno" to={`/questoes?tema=${tema}`}>Ver questões do tema</Link>
      </div>
      {!n && <p className="apoio">Nenhuma questão deste tema serve para treino: são poucas, antigas ou anuladas.</p>}
      <Anotacao alvo={`t:${tema}`} />
      {edital[tema] && <details><summary>O que o edital pede</summary><p className="apoio">Item {edital[tema].referencia}</p><p>{edital[tema].texto}</p></details>}
      {seguinte && <p className="seguinte">Próximo tema: <Link to={`/estudar/${disciplina}/${seguinte.slug}`}>{seguinte.nome}</Link></p>}
    </>
  );
}

export function Edital() {
  useTitulo("Edital");
  const { disciplinas, temas } = useIndice(), r = useResumo(), estado = useEstados(r);
  const conta = (e: string, ts = temas) => ts.filter((t) => estado(t.slug) === e).length;
  const vistos = temas.length - conta("nao_visto");
  return (
    <>
      <p><Link to="/estudar">Estudar</Link></p>
      <h1>Edital</h1>
      <p className="contagem"><b className="titulo"><Contar n={Math.round((100 * vistos) / temas.length)} />%</b><span>do edital visto<br /><span className="apoio">{vistos} de {temas.length} temas</span></span></p>
      <dl className="detalhes">{ESTADOS.map(([e, nome]) => <div key={e}><dt>{nome}</dt><dd>{conta(e)}</dd></div>)}</dl>
      <p className="apoio">O estado muda sozinho conforme você lê e responde. Se você escolher um, vale a sua escolha.</p>
      {disciplinas.map((d) => {
        const meus = temas.filter((t) => t.disciplina === d.slug), n = meus.length - conta("nao_visto", meus);
        return (
          <details key={d.slug} className="grupo">
            <summary>{d.nome} <span className="apoio">{n} de {meus.length}</span></summary>
            <ul className="pautado">
              {meus.map((t) => <li key={t.slug} className="registro"><span><Link to={`/estudar/${d.slug}/${t.slug}`}>{t.nome}</Link></span><SeletorEstado tema={t.slug} nome={t.nome} estado={estado(t.slug)} /></li>)}
            </ul>
          </details>
        );
      })}
    </>
  );
}
