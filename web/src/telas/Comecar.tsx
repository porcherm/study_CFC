import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { Opcoes, useTitulo } from "../componentes/basicos.tsx";
import { FalhaAoSalvar, Rodape } from "../componentes/Moldura.tsx";
import { dataBR, diasAte, useIndice } from "../dados/conteudo.ts";
import { perfil, plano, salvarPlano, type Fase } from "../dados/estudo.ts";
import { criarSessao, minutosPara, novaSemente } from "../dados/sessoes.ts";
import { chaveDia } from "../nucleo/dias.ts";
import { sortear } from "../nucleo/sorteio.ts";
import { DataDaProva, dataValida } from "./Plano.tsx";

const TEMPO = [[30, "30 min"], [60, "1 h"], [120, "2 h"], [180, "3 h"]] as const;
const FASES = [["comecando", "Começando"], ["revisando", "Revisando"], ["refazendo", "Já fiz a prova"]] as const;
const NIVELAMENTO = 10;

/** Primeira visita: três respostas viram o plano. Tudo pode ser pulado e mudado depois. */
export function Comecar() {
  const [pronto, setPronto] = useState(() => (plano.ler().atual?.prova ?? "") > chaveDia(Date.now()));
  return (
    <main className="pagina publica comecar">
      <FalhaAoSalvar />
      {pronto ? <Pronto /> : <Perguntas aoSalvar={() => { setPronto(true); scrollTo(0, 0); }} />}
      <Rodape />
    </main>
  );
}

function Perguntas({ aoSalvar }: { aoSalvar: () => void }) {
  useTitulo("Monte seu plano");
  const { calendario } = useIndice(), ir = useNavigate();
  const [prova, setProva] = useState(calendario.find((c) => diasAte(c.data_prova) > 0)?.data_prova ?? "");
  const [minutos, setMinutos] = useState<number>(60), [fase, setFase] = useState<Fase>("comecando");
  return (
    <>
      <div className="linha-topo"><h1>Monte seu plano</h1><button className="botao" onClick={() => { perfil.mudar((p) => ({ ...p, pulou: true })); ir("/inicio"); }}>Pular</button></div>
      <p className="apoio">Três respostas e você já sabe o que estudar hoje.</p>
      <form onSubmit={(e) => {
        e.preventDefault();
        if (!dataValida(prova)) return;
        perfil.mudar((p) => ({ ...p, fase }));
        salvarPlano(prova, Array<number>(7).fill(minutos));
        aoSalvar();
      }}>
        <DataDaProva titulo="Quando é sua prova?" prova={prova} aoMudar={setProva} />
        <Opcoes titulo="Quanto tempo você tem por dia?" nome="minutos" valor={minutos} aoMudar={setMinutos} opcoes={TEMPO} />
        <p className="apoio">Depois dá para mudar o tempo de cada dia e marcar folgas.</p>
        <Opcoes titulo="Em que ponto você está?" nome="fase" valor={fase} aoMudar={setFase} opcoes={FASES} />
        <button className="botao principal largo" disabled={!dataValida(prova)}>Montar meu plano</button>
      </form>
    </>
  );
}

function Pronto() {
  useTitulo("Seu plano está pronto");
  const { questoes, disciplinas } = useIndice(), ir = useNavigate(), { atual } = plano.usar(), { fase } = perfil.usar();
  const nivelar = () => {
    const pedido = { semente: novaSemente(), quantidade: NIVELAMENTO }, { ids, avisos } = sortear(questoes, disciplinas, pedido);
    ir(`/simulado/${criarSessao({ modo: "nivelamento", titulo: "Nivelamento", real: false, minutos: minutosPara(ids.length), ids, avisos, pedido })}`);
  };
  const estudou = fase === "revisando" || fase === "refazendo";
  const nivelamento = <button key="nivelar" className={`botao largo ${estudou ? "principal" : "contorno"}`} onClick={nivelar}>Fazer o nivelamento</button>;
  const hoje = <Link key="hoje" className={`botao largo ${estudou ? "contorno" : "principal"}`} to="/inicio">Ver o que estudar hoje</Link>;
  return (
    <>
      <h1>Seu plano está pronto</h1>
      {atual && <p className="apoio">Prova em {dataBR(atual.prova)}.</p>}
      <section className="acao" role="status">
        <h2>Quer fazer um nivelamento?</h2>
        <p className="apoio">São {NIVELAMENTO} questões de prova. {estudou ? "Como você já estudou, elas mostram ao plano o que ainda falta." : "Se preferir, comece pela aula de hoje e faça depois."}</p>
        <div className="pilha">{estudou ? [nivelamento, hoje] : [hoje, nivelamento]}</div>
      </section>
      <p className="espaco"><Link to="/conta#lembretes">Criar lembretes na agenda</Link></p>
    </>
  );
}
