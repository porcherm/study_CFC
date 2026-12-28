import { fonteWeb } from "../nucleo/links.ts";
import { RevisaoCaderno } from "../componentes/RevisaoCaderno.tsx";
import { Link } from "react-router";
import { Icone, useTitulo } from "../componentes/basicos.tsx";
import { useConta } from "../dados/conta.ts";
import { Anel, Contar, Semana } from "../componentes/vida.tsx";
import { dataBR, diasAte, useIndice } from "../dados/conteudo.ts";
import { lembretes, meta, perfil, useAtividade, useDesafios, usePlano, useResumo, useVencidos } from "../dados/estudo.ts";
import { useSessoes } from "../dados/sessoes.ts";
import { avisoDeInscricao } from "../nucleo/agenda.ts";
import { chaveDia } from "../nucleo/dias.ts";
import { formatar, restante } from "../nucleo/cronometro.ts";
import { Andamento, estaSemana, useNomeDoDesafio } from "./Desafios.tsx";
import { useRefazer } from "./Erros.tsx";
import { quantos } from "./Estudar.tsx";
import { Hoje } from "./Plano.tsx";

export function Inicio() {
  useTitulo("Início");
  const { calendario } = useIndice(), conta = useConta();
  const sessoes = useSessoes();
  const proxima = calendario.find((c) => diasAte(c.data_prova) >= 0);
  const aberta = sessoes.find((s) => !s.finalizadaEm);
  const r = useResumo(), cartoes = useVencidos(), refazer = useRefazer(), erros = r.errosDeHoje.length;
  const { questoes: alvo } = meta.usar(), { questoesHoje, seguidos, total } = useAtividade(), { atual: plano, dias: agenda } = usePlano(r);
  const comPlano = !!plano && agenda.length > 0, prontos = plano?.hoje?.prontos ?? [], falta = comPlano && agenda[0].blocos.some((_, i) => !prontos.includes(i));
  const { avisar } = lembretes.usar(), inscricao = proxima && avisar ? avisoDeInscricao(proxima, chaveDia(Date.now())) : null;
  // Quem acabou de entrar pode ter um plano a caminho, vindo de outro aparelho.
  const { fase, pulou } = perfil.usar(), novato = !plano && !fase && !pulou && conta.estado !== "abrindo" && conta.estado !== "enviando";
  const semana = estaSemana(), desafios = useDesafios(r).filter((d) => d.semana === semana), nome = useNomeDoDesafio();
  const dias = proxima ? diasAte(proxima.data_prova) : 0;
  return (
    <>
      <div className="linha-topo"><h1>Início</h1><Link className="botao ir-conta" to="/conta"><Icone nome="conta" />Seus dados</Link></div><RevisaoCaderno />
      <div className="com-painel metade"><div>
      <section className={`capa ${questoesHoje >= alvo ? "meta-atingida" : ""}`} aria-label="Seu ritmo">
        <div className="capa-topo">
          {proxima ? (
            <p className="contagem">
              <b className="titulo"><Contar n={dias} /></b>
              <span>{dias === 1 ? "dia" : "dias"} até a prova<br />
                <a className="apoio" href={fonteWeb(proxima.fonte_url)}>{proxima.status_data === "prevista" ? "Prevista para" : "Marcada para"} {dataBR(proxima.data_prova)}</a>
              </span>
            </p>
          ) : <p>A próxima prova ainda não tem data.</p>}
          <div className="meta-anel"><div><Anel parte={questoesHoje / alvo} /><b className="titulo"><Contar n={questoesHoje} /></b></div><b>Meta de hoje</b><span className="apoio">{questoesHoje} de {alvo} questões</span></div>
        </div>
        <Semana total={total} />
        {seguidos > 1 && <p className="seguidos">{seguidos} dias seguidos de estudo</p>}
        <p className="apoio regra">Uma questão ou um cartão já conta o dia.</p>
      </section>
      {desafios.length > 0 && (
        <>
          <h2>{desafios.length === 1 ? "Desafio da semana" : "Desafios da semana"}</h2>
          <ul className="pautado">
            {desafios.map((d) => <li key={d.chave}><Link className="registro" to="/desafios"><span><b>{nome(d.disciplina)}</b><Andamento d={d} />{d.feitas >= d.meta && <span className="apoio">Concluído</span>}</span><Icone nome="seta" /></Link></li>)}
          </ul>
        </>
      )}
      {proxima && inscricao && (
        <p className="faixa"><Icone nome="aviso" /><span>
          {inscricao === "aberta" ? `Época de inscrição: até ${dataBR(proxima.inscricao_fim!)}.` : `Inscrições de ${dataBR(proxima.inscricao_inicio!)} a ${dataBR(proxima.inscricao_fim!)}.`}
          {proxima.status_data === "prevista" && " Datas previstas."} <a href={fonteWeb(proxima.fonte_url)}>Confira no CFC</a>. <Link to="/conta">Criar lembretes</Link>
        </span></p>
      )}
      </div><div>
      <section className="acao">
        {aberta ? (
          <>
            <h2>{aberta.titulo}</h2>
            <p className="apoio">Você parou na questão {aberta.atual + 1} de {aberta.ids.length}. Restam {formatar(restante(aberta.cronometro, Date.now()))}.</p>
            <Link className="botao principal largo" to={`/simulado/${aberta.id}`}>{aberta.modo === "oficial" ? "Continuar prova" : "Continuar simulado"}</Link>
          </>
        ) : cartoes > 0 ? (
          <>
            <h2>{quantos(cartoes, "cartão", "cartões")} para revisar</h2>
            <p className="apoio">Revisar no dia certo é o que faz lembrar na prova.</p>
            <Link className="botao principal largo" to="/cartoes/revisar">Revisar {quantos(cartoes, "cartão", "cartões")}</Link>
          </>
        ) : erros > 0 ? (
          <>
            <h2>{quantos(erros, "erro volta", "erros voltam")} hoje</h2>
            <p className="apoio">Refaça para ver se já sabe.</p>
            <button className="botao principal largo" onClick={() => refazer(r.errosDeHoje)}>Revisar {quantos(Math.min(50, erros), "erro", "erros")}</button>
          </>
        ) : falta ? (
          <>
            <h2>Hoje no seu plano</h2>
            <Hoje blocos={agenda[0].blocos} prontos={prontos} />
          </>
        ) : novato ? (
          <>
            <h2>O que estudar hoje?</h2>
            <p className="apoio">Responda três perguntas e receba um plano até a prova.</p>
            <Link className="botao principal largo" to="/comecar">Montar meu plano</Link>
          </>
        ) : (
          <>
            <h2>{sessoes.length ? "Pronto para mais um?" : "Comece com um simulado"}</h2>
            <p className="apoio">Escolha 5, 10, 20 ou 50 questões.</p>
            <Link className="botao principal largo" to="/simulados/novo">Montar simulado</Link>
            {!comPlano && <p className="espaco"><Link to="/plano">Montar plano de estudos</Link></p>}
          </>
        )}
      </section>
      {falta && (aberta || cartoes > 0 || erros > 0) && <><h2>Hoje no seu plano</h2><Hoje blocos={agenda[0].blocos} prontos={prontos} /></>}
      </div></div>
    </>
  );
}
