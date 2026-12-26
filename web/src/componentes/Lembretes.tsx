import { baixar } from "../dados/baralhos.ts";
import { dataBR, diasAte, useIndice } from "../dados/conteudo.ts";
import { lembretes, plano } from "../dados/estudo.ts";
import { arquivoDeAgenda, lembreteDeRevisao, lembretesDaProva, linkDoGoogle } from "../nucleo/agenda.ts";
import { chaveDia } from "../nucleo/dias.ts";

/** O site não tem servidor para avisar quando está fechado: quem avisa é a agenda do aparelho. */
export function Lembretes() {
  const { calendario } = useIndice(), { avisar, hora } = lembretes.usar(), hoje = chaveDia(Date.now()), { atual } = plano.usar();
  const proxima = calendario.find((c) => diasAte(c.data_prova) >= 0), prova = atual && atual.prova > hoje ? atual.prova : proxima?.data_prova;
  const mudar = (x: Partial<{ avisar: boolean; hora: string }>) => lembretes.mudar((l) => ({ ...l, ...x }));
  const lista = [...(proxima ? lembretesDaProva(proxima, hoje) : []), ...(prova && prova > hoje && hora ? [lembreteDeRevisao(hora, prova, hoje, location.origin)] : [])];
  return (
    <section id="lembretes">
      <h2>Lembretes</h2>
      <p className="apoio">Quem avisa é a agenda do seu aparelho, mesmo com o site fechado. Para desligar, apague os eventos na agenda.</p>
      <label className="campo">Hora de revisar, todo dia até a prova<input type="time" value={hora} onChange={(e) => mudar({ hora: e.target.value })} /></label>
      {lista.length > 0 && (
        <>
          <div className="acoes-linha"><button className="botao contorno" onClick={() => baixar("lembretes-exame.ics", arquivoDeAgenda(lista, new Date()), "text/calendar")}>Baixar para a agenda</button></div>
          <details>
            <summary>Criar um por um no Google Agenda</summary>
            <ul className="lista">{lista.map((l) => <li key={l.id}><a href={linkDoGoogle(l)} target="_blank" rel="noreferrer">{l.titulo}</a>, {l.diario ? `todo dia às ${l.diario.hora}` : dataBR(l.dia)}</li>)}</ul>
          </details>
        </>
      )}
      <div className="marcas"><label><input type="checkbox" checked={avisar} onChange={(e) => mudar({ avisar: e.target.checked })} />Avisar no Início quando for época de inscrição</label></div>
    </section>
  );
}
