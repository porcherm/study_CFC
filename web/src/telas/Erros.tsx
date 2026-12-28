import { Link, useNavigate } from "react-router";
import { Icone, useTitulo } from "../componentes/basicos.tsx";
import { useParecidas } from "../componentes/estudo.tsx";
import { dataBR, useIndice, useQuestoes } from "../dados/conteudo.ts";
import { criarCartoesDeQuestoes, motivos, useResumo } from "../dados/estudo.ts";
import { semMarcas } from "../dados/busca.ts";
import { criarSessao, minutosPara } from "../dados/sessoes.ts";
import { chaveDia } from "../nucleo/dias.ts";
import { MOTIVOS } from "../nucleo/erros.ts";
import { useState } from "react";
import { quantos } from "./Estudar.tsx";

export function useRefazer() {
  const ir = useNavigate();
  return (ids: readonly string[]) => {
    const lista = ids.slice(0, 50);
    ir(`/simulado/${criarSessao({ modo: "erros", titulo: "Caderno de erros", real: false, minutos: minutosPara(lista.length), ids: [...lista] })}`);
  };
}

export function Erros() {
  useTitulo("Caderno de erros");
  const { temas, questoes: resumo } = useIndice(), { caderno, errosDeHoje } = useResumo(), motivo = motivos.usar(), refazer = useRefazer();
  const abertos = [...caderno.values()].sort((a, b) => a.proxima.localeCompare(b.proxima)), ids = abertos.map((e) => e.id);
  const { questoes } = useQuestoes(ids), [recado, setRecado] = useState(""), parecidas = useParecidas(ids);
  const tema = new Map(resumo.map((q) => [q.id, q.tema])), hoje = chaveDia(Date.now());
  const grupos = [...MOTIVOS, [undefined, "Sem motivo marcado"] as const].map(([m, nome]) => [nome, abertos.filter((e) => motivo[e.id] === m)] as const);
  return (
    <>
      <p><Link to="/estudar">Estudar</Link></p>
      <h1>Caderno de erros</h1><Link to="/caderno?f=Questões">Minhas notas de questões</Link>
      {!abertos.length ? (
        <div className="estado"><p>Nenhum erro para revisar. Faça um simulado rápido de 10 questões.</p><Link className="botao principal" to="/simulados/novo">Montar simulado</Link></div>
      ) : (
        <>
          <p className="apoio">Cada erro volta em 1, 7 e 21 dias. Sai do caderno depois de dois acertos seguidos na data certa.</p>
          <section className="acao">
            <h2>{errosDeHoje.length ? `${quantos(errosDeHoje.length, "erro", "erros")} para hoje` : "Nada para hoje"}</h2>
            <p className="apoio">{errosDeHoje.length ? "As questões voltam sem a resposta." : `Próxima revisão em ${dataBR(abertos[0].proxima)}.`}</p>
            {errosDeHoje.length > 0 && <button className="botao principal largo" onClick={() => refazer(errosDeHoje)}>Revisar {quantos(Math.min(50, errosDeHoje.length), "erro", "erros")}</button>}
          </section>
          <div className="acoes-linha">
            <button className="botao contorno" onClick={() => refazer(ids)}>{ids.length > 50 ? "Praticar 50 agora" : "Praticar todos agora"}</button>
            {parecidas.quantas > 0 && <button className="botao contorno" onClick={parecidas.treinar}>Treinar {quantos(parecidas.quantas, "parecida", "parecidas")}</button>}
            <button className="botao contorno" onClick={() => { const n = criarCartoesDeQuestoes(ids, (id) => tema.get(id)); setRecado(n ? `${quantos(n, "cartão criado", "cartões criados")}.` : "Todos já têm cartão."); }}>Criar cartões</button>
          </div>
          <p role="status">{recado}</p>
          {grupos.map(([nome, es]) => es.length > 0 && (
            <section key={nome}>
              <h2>{nome} <span className="apoio">{es.length}</span></h2>
              <ul className="pautado">
                {es.map((e) => (
                  <li key={e.id}><Link className="registro" to={`/questao/${e.id}`}>
                    <span><b className="resumo">{questoes?.get(e.id) ? semMarcas(questoes.get(e.id)!.enunciado_md) : temas.find((t) => t.slug === tema.get(e.id))?.nome}</b>
                      <span className="apoio">{temas.find((t) => t.slug === tema.get(e.id))?.nome}. {e.proxima <= hoje ? "Para hoje" : `Volta em ${dataBR(e.proxima)}`}{e.erros > 1 && `. Errada ${e.erros} vezes`}</span></span><Icone nome="seta" />
                  </Link></li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </>
  );
}
