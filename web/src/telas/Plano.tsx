import { fonteWeb } from "../nucleo/links.ts";
import { useState } from "react";
import { RevisaoCaderno } from "../componentes/RevisaoCaderno.tsx";
import { Link } from "react-router";
import { Icone, Opcoes, useTitulo } from "../componentes/basicos.tsx";
import { dataBR, diasAte, useIndice } from "../dados/conteudo.ts";
import { marcarBloco, plano, salvarPlano, usePlano, useResumo, useVencidos } from "../dados/estudo.ts";
import { chaveDia, comoData, diasEntre, segundaDe, somarDias } from "../nucleo/dias.ts";
import { type Bloco, type DiaDoPlano } from "../nucleo/plano.ts";

const SEMANA = [[1, "Segunda"], [2, "Terça"], [3, "Quarta"], [4, "Quinta"], [5, "Sexta"], [6, "Sábado"], [0, "Domingo"]] as const;
const TEMPOS = [0, 30, 60, 90, 120, 180, 240, 300, 360, 480];
export const tempo = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`);
const nomeDoDia = (dia: string) => comoData(dia).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit" });

export function useBloco() {
  const { temas, disciplinas } = useIndice(), cartoes = useVencidos();
  return (b: Bloco): { nome: string; sobre: string; para: string } => {
    if (b.tipo === "simulado") return { nome: `Simulado de ${b.questoes} questões`, sobre: tempo(b.minutos), para: "/simulados/novo" };
    if (b.tipo === "revisao") return { nome: "Revisão", sobre: `${tempo(b.minutos)} de cartões e erros`, para: cartoes ? "/cartoes/revisar" : "/erros" };
    const t = temas.find((x) => x.slug === b.tema);
    return { nome: t?.nome ?? b.tema, sobre: `${tempo(b.minutos)}, ${disciplinas.find((d) => d.slug === t?.disciplina)?.nome ?? ""}`, para: `/estudar/${t?.disciplina}/${b.tema}` };
  };
}

/** Blocos de hoje, com a marca de feito. */
export function Hoje({ blocos, prontos }: { blocos: readonly Bloco[]; prontos: readonly number[] }) {
  const ver = useBloco();
  if (!blocos.length) return <p>Hoje é dia de folga no seu plano.</p>;
  return (
    <ul className="pautado">
      {blocos.map((b, i) => {
        const v = ver(b);
        return (
          <li key={i} className="tarefa">
            <input type="checkbox" aria-label={`Feito: ${v.nome}`} checked={prontos.includes(i)} onChange={(e) => marcarBloco(i, e.target.checked)} />
            <Link className="registro" to={v.para}><span><b>{v.nome}</b><span className="apoio">{v.sobre}</span></span><Icone nome="seta" /></Link>
          </li>
        );
      })}
    </ul>
  );
}

export const dataValida = (prova: string) => { const hoje = chaveDia(Date.now()); return prova > hoje && diasEntre(hoje, prova) <= 730; };
export function DataDaProva({ titulo, prova, aoMudar }: { titulo: string; prova: string; aoMudar: (dia: string) => void }) {
  const proxima = useIndice().calendario.find((c) => diasAte(c.data_prova) > 0);
  return (
    <>
      <label className="campo">{titulo}<input type="date" required min={somarDias(chaveDia(Date.now()), 1)} value={prova} onChange={(e) => aoMudar(e.target.value)} /></label>
      {proxima && prova === proxima.data_prova && <p className="apoio">{proxima.status_data === "prevista" ? "Data prevista pelo CFC" : "Data marcada pelo CFC"}. <a href={fonteWeb(proxima.fonte_url)}>Fonte</a></p>}
    </>
  );
}

/** O mesmo tempo todos os dias. -1 quando os dias são diferentes. */
export const TempoPorDia = ({ minutos, aoMudar }: { minutos: number; aoMudar: (m: number) => void }) =>
  <Opcoes titulo="Quanto tempo você tem por dia?" nome="minutos" valor={minutos} aoMudar={aoMudar} opcoes={[[30, "30 min"], [60, "1 h"], [120, "2 h"], [180, "3 h"]]} />;

function Formulario({ aoSalvar }: { aoSalvar: () => void }) {
  const { calendario } = useIndice(), { atual } = plano.usar(), hoje = chaveDia(Date.now());
  const proxima = calendario.find((c) => diasAte(c.data_prova) > 0);
  const [prova, setProva] = useState(atual && atual.prova > hoje ? atual.prova : proxima?.data_prova ?? "");
  const [minutos, setMinutos] = useState<number[]>(atual?.minutos ?? Array<number>(7).fill(60));
  // Quem já tem dias diferentes vê os dias abertos.
  const igual = minutos.every((m) => m === minutos[0]), [ajustar, setAjustar] = useState(!igual);
  const total = minutos.reduce((a, b) => a + b, 0), valida = dataValida(prova);
  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      if (!valida || !total) return;
      salvarPlano(prova, minutos);
      aoSalvar();
    }}>
      <DataDaProva titulo="Data da prova" prova={prova} aoMudar={setProva} />
      <TempoPorDia minutos={igual ? minutos[0] : -1} aoMudar={(m) => setMinutos(Array<number>(7).fill(m))} />
      <details open={ajustar} onToggle={(e) => setAjustar(e.currentTarget.open)}>
        <summary>Ajustar cada dia e marcar folgas</summary>
        <fieldset className="horas">
          <legend>Tempo livre em cada dia da semana</legend>
          {SEMANA.map(([d, nome]) => (
            <label key={d}>{nome}
              <select value={minutos[d]} onChange={(e) => setMinutos(minutos.map((m, i) => (i === d ? Number(e.target.value) : m)))}>
                {TEMPOS.map((m) => <option key={m} value={m}>{m ? tempo(m) : "Folga"}</option>)}
              </select>
            </label>
          ))}
        </fieldset>
      </details>
      <p role="status" className="contador">{!prova ? "Escolha a data da prova." : !valida ? "A data precisa ser depois de hoje e em até 2 anos." : total ? `${tempo(total)} por semana.` : "Escolha pelo menos um dia para estudar."}</p>
      <button className="botao principal largo" disabled={!valida || !total}>{atual ? "Refazer plano" : "Montar plano"}</button>
    </form>
  );
}


export function Plano() {
  useTitulo("Plano de estudos");
  const { atual, dias } = usePlano(useResumo()), ver = useBloco(), [editando, setEditando] = useState(false);
  if (!atual || !dias.length || editando)
    return (
      <>
        <p><Link to="/estudar">Estudar</Link></p>
        <h1>Plano de estudos</h1><RevisaoCaderno />
        <p className="apoio">{atual?.prova === chaveDia(Date.now()) ? "Sua prova é hoje. Boa prova! Para continuar depois, escolha a próxima data." : atual && !dias.length ? "A data da sua prova já passou. Escolha a próxima." : "Diga quando é a prova e quanto tempo você tem. O plano dá mais tempo ao que pesa mais e ao que você erra mais."}</p>
        <Formulario aoSalvar={() => setEditando(false)} />
        {editando && <button className="botao largo" onClick={() => setEditando(false)}>Cancelar</button>}
      </>
    );
  const semanas = new Map<string, DiaDoPlano[]>();
  for (const d of dias) semanas.set(segundaDe(d.dia), [...(semanas.get(segundaDe(d.dia)) ?? []), d]);
  const [[, esta], ...outras] = [...semanas], reta = dias.find((d) => d.retaFinal);
  const linhas = (ds: DiaDoPlano[]) => (
    <ul className="agenda">
      {ds.map((d) => (
        <li key={d.dia}>
          <h3>{nomeDoDia(d.dia)}</h3>
          {d.blocos.length ? <ul>{d.blocos.map((b, i) => { const v = ver(b); return <li key={i}><Link to={v.para}>{v.nome}</Link> <span className="apoio">{tempo(b.minutos)}</span></li>; })}</ul> : <p className="apoio">Folga</p>}
        </li>
      ))}
    </ul>
  );
  return (
    <>
      <p><Link to="/estudar">Estudar</Link></p>
      <h1>Plano de estudos</h1><RevisaoCaderno />
      <p className="apoio">Prova em {dataBR(atual.prova)}. {reta && `Reta final a partir de ${dataBR(reta.dia)}, com simulados e revisão.`}</p>
      <section className="acao semana">
        <h2>Hoje</h2>
        <Hoje blocos={dias[0].blocos} prontos={atual.hoje?.prontos ?? []} />
        {esta.length > 1 && <><h2>Resto da semana</h2>{linhas(esta.slice(1))}</>}
      </section>
      <p className="apoio">Se você perder um dia, os temas dele voltam para a fila. Nada se acumula.</p>
      {outras.length > 0 && <h2>Próximas semanas</h2>}
      {outras.map(([s, ds]) => (
        <details key={s} className="grupo">
          <summary>{dataBR(ds[0].dia).slice(0, 5)} a {dataBR(ds.at(-1)!.dia).slice(0, 5)} <span className="apoio">{tempo(ds.flatMap((d) => d.blocos).reduce((t, b) => t + b.minutos, 0))}{ds.some((d) => d.retaFinal) && ", reta final"}</span></summary>
          {linhas(ds)}
        </details>
      ))}
      <button className="botao contorno" onClick={() => { setEditando(true); scrollTo(0, 0); }}>Mudar data ou horários</button>
    </>
  );
}
