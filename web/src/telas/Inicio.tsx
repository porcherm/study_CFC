import { Link } from "react-router";
import { Icone, useTitulo } from "../componentes/basicos.tsx";
import { dataBR, diasAte, useIndice } from "../dados/conteudo.ts";
import { respondidasHoje, useSessoes } from "../dados/sessoes.ts";
import { formatar, restante } from "../nucleo/cronometro.ts";

export function Inicio() {
  useTitulo("Início");
  const { calendario } = useIndice();
  const sessoes = useSessoes();
  const proxima = calendario.find((c) => diasAte(c.data_prova) >= 0);
  const aberta = sessoes.find((s) => !s.finalizadaEm);
  const feitas = sessoes.filter((s) => s.resultado).sort((a, b) => b.finalizadaEm! - a.finalizadaEm!);
  const ultima = feitas[0], hoje = respondidasHoje(sessoes);
  const dias = proxima ? diasAte(proxima.data_prova) : 0;
  return (
    <>
      <h1>Início</h1>
      {proxima && (
        <p className="contagem">
          <b className="titulo">{dias}</b>
          <span>{dias === 1 ? "dia" : "dias"} até a prova<br />
            <a className="apoio" href={proxima.fonte_url}>{proxima.status_data === "prevista" ? "Prevista para" : "Marcada para"} {dataBR(proxima.data_prova)}</a>
          </span>
        </p>
      )}
      <section className="acao">
        {aberta ? (
          <>
            <h2>{aberta.titulo}</h2>
            <p className="apoio">Você parou na questão {aberta.atual + 1} de {aberta.ids.length}. Restam {formatar(restante(aberta.cronometro, Date.now()))}.</p>
            <Link className="botao principal largo" to={`/simulado/${aberta.id}`}>{aberta.modo === "oficial" ? "Continuar prova" : "Continuar simulado"}</Link>
          </>
        ) : (
          <>
            <h2>{ultima ? "Pronto para mais um?" : "Comece com um simulado"}</h2>
            <p className="apoio">Escolha 5, 10, 20 ou 50 questões.</p>
            <Link className="botao principal largo" to="/simulados/novo">Montar simulado</Link>
          </>
        )}
      </section>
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
        {hoje > 0 && <li className="registro"><span><b>Respondidas hoje</b></span><span className="valor titulo">{hoje}</span></li>}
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
    </>
  );
}
