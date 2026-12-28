import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { Icone, Opcoes, useTitulo } from "../componentes/basicos.tsx";
import { dataBR, useIndice } from "../dados/conteudo.ts";
import { avulsas, desafios, prioridadeDe, useDesafios, useResumo } from "../dados/estudo.ts";
import { criarSessao, historico, minutosPara, novaSemente, useSessoes } from "../dados/sessoes.ts";
import { chaveDoDesafio, feitasNaSemana, TODAS, type Desafio } from "../nucleo/desafios.ts";
import { chaveDia, diasEntre, segundaDe, somarDias } from "../nucleo/dias.ts";
import { disponiveis, sortear } from "../nucleo/sorteio.ts";
import { quantos } from "./Estudar.tsx";

const METAS = [10, 20, 30, 50] as const, POR_TREINO = 10;
export const estaSemana = () => segundaDe(chaveDia(Date.now()));

export function useNomeDoDesafio() {
  const { disciplinas } = useIndice();
  return (d: string) => (d === TODAS ? "Qualquer disciplina" : disciplinas.find((x) => x.slug === d)?.nome ?? d);
}
export const Andamento = ({ d }: { d: Desafio }) => (
  <span className="dominio">
    <span className="trilho" aria-hidden="true"><i style={{ width: `${Math.min(100, (100 * d.feitas) / d.meta)}%` }} /></span>
    <span className="apoio">{d.feitas} de {d.meta}</span>
  </span>
);

export function Desafios() {
  useTitulo("Desafios da semana");
  const r = useResumo(), todos = useDesafios(r), nome = useNomeDoDesafio(), semana = estaSemana();
  const { questoes, disciplinas } = useIndice(), sessoes = useSessoes(), { lista } = avulsas.usar(), ir = useNavigate();
  const meus = todos.filter((d) => d.semana === semana), antigos = todos.filter((d) => d.semana < semana);
  const restam = diasEntre(chaveDia(Date.now()), somarDias(semana, 6));
  const praticar = (d: Desafio) => {
    const feitas = feitasNaSemana(r.eventos, semana), pedido = {
      semente: novaSemente(), quantidade: Math.min(POR_TREINO, d.meta - d.feitas), disciplinas: d.disciplina === TODAS ? [] : [d.disciplina],
      somente: questoes.filter((q) => !feitas.has(q.id)).map((q) => q.id), evitar: [...historico(sessoes, lista).vistas],
    };
    const { ids } = sortear(questoes, disciplinas, pedido);
    ir(`/simulado/${criarSessao({ modo: "trilha", titulo: `Desafio: ${nome(d.disciplina)}`, real: false, minutos: minutosPara(ids.length), ids, pedido })}`);
  };
  return (
    <>
      <p><Link to="/estudar">Estudar</Link></p>
      <h1>Desafios da semana</h1>
      <p className="apoio">Vão de segunda a domingo. Cada questão conta uma vez, depois de corrigida, em qualquer parte do site.</p>
      {meus.map((d) => (
        <section className="acao" key={d.chave} aria-label={nome(d.disciplina)}>
          <h2>{nome(d.disciplina)}</h2>
          <Andamento d={d} />
          {d.feitas >= d.meta ? <p className="verde concluido"><Icone nome="certo" />Desafio concluído</p>
            : <p className="apoio">{d.meta - d.feitas === 1 ? "Falta 1 questão" : `Faltam ${d.meta - d.feitas} questões`}. {restam ? `Você tem hoje e mais ${quantos(restam, "dia", "dias")}.` : "Hoje é o último dia."}</p>}
          <div className="acoes-linha">
            {d.feitas < d.meta && <button className="botao principal" onClick={() => praticar(d)}>Praticar {Math.min(POR_TREINO, d.meta - d.feitas)}</button>}
            <button className="botao" onClick={() => desafios.mudar(({ [d.chave]: _, ...resto }) => resto)}>Tirar desafio</button>
          </div>
        </section>
      ))}
      <h2>{meus.length ? "Outro desafio" : "Crie o desafio desta semana"}</h2>
      <Novo semana={semana} />
      {antigos.length > 0 && (
        <>
          <h2>Semanas anteriores</h2>
          <ul className="pautado">
            {antigos.map((d) => (
              <li key={d.chave}><div className="registro"><span><b>{nome(d.disciplina)}</b><span className="apoio">Semana de {dataBR(d.semana)}. {d.feitas >= d.meta ? "Concluído" : "Não concluído"}</span><Andamento d={d} /></span></div></li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

function Novo({ semana }: { semana: string }) {
  const { questoes, disciplinas, temas } = useIndice(), r = useResumo(), metas = desafios.usar();
  // Começa pela disciplina que mais pesa na nota e ainda falta dominar.
  const [disciplina, setDisciplina] = useState(() => {
    const p = prioridadeDe(r), soma = (d: string) => temas.reduce((s, t) => s + (t.disciplina === d ? p[t.slug] : 0), 0);
    return [...disciplinas].sort((a, b) => soma(b.slug) - soma(a.slug))[0].slug;
  });
  const [pedida, setPedida] = useState<number>(30);
  // A meta não passa do que existe: cada questão conta uma vez.
  const ha = disponiveis(questoes, { disciplinas: disciplina === TODAS ? [] : [disciplina] }).length, opcoes = METAS.filter((n) => n <= ha), meta = Math.min(pedida, opcoes.at(-1)!);
  const doTema = new Map(questoes.map((q) => [q.id, q.disciplina])), feitas = [...feitasNaSemana(r.eventos, semana)].filter((id) => disciplina === TODAS || doTema.get(id) === disciplina).length;
  const chave = chaveDoDesafio(semana, disciplina);
  return (
    <form onSubmit={(e) => { e.preventDefault(); desafios.mudar((m) => ({ ...m, [chave]: meta })); scrollTo(0, 0); }}>
      <label className="campo">Disciplina<select value={disciplina} onChange={(e) => setDisciplina(e.target.value)}><option value={TODAS}>Qualquer disciplina</option>{disciplinas.map((d) => <option key={d.slug} value={d.slug}>{d.nome}</option>)}</select></label>
      <Opcoes titulo="Quantas questões" nome="meta-desafio" valor={meta} aoMudar={setPedida} opcoes={opcoes.map((n) => [n, String(n)] as const)} />
      <p role="status" className="contador">{feitas > 0 && `Você já fez ${quantos(feitas, "questão", "questões")} nesta semana, e elas contam.`}</p>
      <button className="botao principal" disabled={feitas >= meta || metas[chave] === meta}>{chave in metas ? "Mudar desafio" : "Criar desafio"}</button>
    </form>
  );
}
