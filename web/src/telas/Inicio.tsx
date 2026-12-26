import { Link } from "react-router";
import { Icone, useTitulo } from "../componentes/basicos.tsx";
import { TEM_NUVEM, useConta } from "../dados/conta.ts";
import { Anel, Contar, Semana } from "../componentes/vida.tsx";
import { dataBR, diasAte, useIndice } from "../dados/conteudo.ts";
import { lembretes, meta, useAtividade, usePlano, useResumo, useVencidos } from "../dados/estudo.ts";
import { useSessoes } from "../dados/sessoes.ts";
import { avisoDeInscricao } from "../nucleo/agenda.ts";
import { chaveDia } from "../nucleo/dias.ts";
import { formatar, restante } from "../nucleo/cronometro.ts";
import { useRefazer } from "./Erros.tsx";
import { quantos } from "./Estudar.tsx";
import { Hoje } from "./Plano.tsx";

export function Inicio() {
  useTitulo("Início");
  const { calendario } = useIndice(), conta = useConta();
  const sessoes = useSessoes();
  const proxima = calendario.find((c) => diasAte(c.data_prova) >= 0);
  const aberta = sessoes.find((s) => !s.finalizadaEm);
  const feitas = sessoes.filter((s) => s.resultado).sort((a, b) => b.finalizadaEm! - a.finalizadaEm!);
  const ultima = feitas[0], r = useResumo(), cartoes = useVencidos(), refazer = useRefazer(), erros = r.errosDeHoje.length;
  const { questoes: alvo } = meta.usar(), { questoesHoje, seguidos, total } = useAtividade(), { atual: plano, dias: agenda } = usePlano(r);
  const comPlano = !!plano && agenda.length > 0, prontos = plano?.hoje?.prontos ?? [], falta = comPlano && agenda[0].blocos.some((_, i) => !prontos.includes(i));
  const { avisar } = lembretes.usar(), inscricao = proxima && avisar ? avisoDeInscricao(proxima, chaveDia(Date.now())) : null;
  const dias = proxima ? diasAte(proxima.data_prova) : 0;
  return (
    <>
      <div className="linha-topo"><h1>Início</h1><Link className="botao ir-conta" to={TEM_NUVEM && conta.estado === "fora" ? "/entrar" : "/conta"}><Icone nome="conta" />{TEM_NUVEM && conta.estado === "fora" ? "Entrar" : "Conta"}</Link></div>
      <div className="com-painel"><div>
      <section className="capa" aria-label="Seu ritmo">
        <div className="capa-topo">
          {proxima ? (
            <p className="contagem">
              <b className="titulo"><Contar n={dias} /></b>
              <span>{dias === 1 ? "dia" : "dias"} até a prova<br />
                <a className="apoio" href={proxima.fonte_url}>{proxima.status_data === "prevista" ? "Prevista para" : "Marcada para"} {dataBR(proxima.data_prova)}</a>
              </span>
            </p>
          ) : <p>A próxima prova ainda não tem data.</p>}
          <div className="meta-anel"><div><Anel parte={questoesHoje / alvo} /><b className="titulo"><Contar n={questoesHoje} /></b></div><b>Meta de hoje</b><span className="apoio">{questoesHoje} de {alvo} questões</span></div>
        </div>
        <Semana total={total} />
        {seguidos > 1 && <p className="seguidos">{seguidos} dias seguidos de estudo</p>}
      </section>
      {proxima && inscricao && (
        <p className="faixa"><Icone nome="aviso" /><span>
          {inscricao === "aberta" ? `Época de inscrição: até ${dataBR(proxima.inscricao_fim!)}.` : `Inscrições de ${dataBR(proxima.inscricao_inicio!)} a ${dataBR(proxima.inscricao_fim!)}.`}
          {proxima.status_data === "prevista" && " Datas previstas."} <a href={proxima.fonte_url}>Confira no CFC</a>. <Link to="/conta">Criar lembretes</Link>
        </span></p>
      )}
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
        ) : (
          <>
            <h2>{ultima ? "Pronto para mais um?" : "Comece com um simulado"}</h2>
            <p className="apoio">Escolha 5, 10, 20 ou 50 questões.</p>
            <Link className="botao principal largo" to="/simulados/novo">Montar simulado</Link>
          </>
        )}
      </section>
      {falta && (aberta || cartoes > 0 || erros > 0) && <><h2>Hoje no seu plano</h2><Hoje blocos={agenda[0].blocos} prontos={prontos} /></>}
      </div><div>
      <ul className="pautado">
        {ultima?.resultado && (
          <li><Link className="registro" to={`/simulado/${ultima.id}/resultado`}>
            <span><b>Última nota</b><span className="apoio">{ultima.titulo}</span></span>
            <span className="valor titulo">{ultima.resultado.nota} de {ultima.resultado.total}</span><Icone nome="seta" />
          </Link></li>
        )}
        <li><Link className="registro" to="/provas">
          <span><b>Provas anteriores</b><span className="apoio">Completas, na ordem original</span></span><Icone nome="seta" />
        </Link></li>
        <li><Link className="registro" to="/simulados/novo"><span><b>Simulados</b><span className="apoio">Completo, rápido ou do seu jeito</span></span><Icone nome="seta" /></Link></li>
        {!comPlano && <li><Link className="registro" to="/plano"><span><b>Plano de estudos</b><span className="apoio">O que estudar em cada dia até a prova</span></span><Icone nome="seta" /></Link></li>}
      </ul>
      {feitas.length > 1 && (
        <>
          <h2>Feitas antes</h2>
          <ul className="pautado">
            {feitas.slice(1, 11).map((s) => (
              <li key={s.id}><Link className="registro" to={`/simulado/${s.id}/resultado`}>
                <span><b>{s.titulo}</b><span className="apoio">{new Date(s.finalizadaEm!).toLocaleDateString("pt-BR")}</span></span>
                <span className="valor titulo">{s.resultado!.nota} de {s.resultado!.total}</span><Icone nome="seta" />
              </Link></li>
            ))}
          </ul>
        </>
      )}
      </div></div>
    </>
  );
}
