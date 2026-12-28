import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { Opcoes, useTitulo } from "../componentes/basicos.tsx";
import { useIndice } from "../dados/conteudo.ts";
import { avulsas, favoritos, prioridadeDe, useResumo } from "../dados/estudo.ts";
import { lerLink } from "../dados/link.ts";
import { criarSessao, historico, minutosPara, novaSemente, ultimosSimulados, useSessoes, type Modo } from "../dados/sessoes.ts";
import { disponiveis, sortear, sortearAdaptativo, type Pedido } from "../nucleo/sorteio.ts";

export const hoje = () => new Date().toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
type Origem = "todas" | "favoritas" | "novas" | "erradas" | "chutadas";

export function NovoSimulado() {
  const [url] = useSearchParams();
  return url.has("q") ? <Compartilhado busca={url} /> : <Montar />;
}

function Compartilhado({ busca }: { busca: URLSearchParams }) {
  useTitulo("Simulado compartilhado");
  const { questoes } = useIndice(), ir = useNavigate(), x = lerLink(busca, questoes);
  if (!x) return <><h1>Este link não funciona</h1><p>Ele pode ter sido cortado ao copiar. Peça o link de novo ou <Link to="/simulados/novo">monte o seu simulado</Link>.</p></>;
  const n = x.ids.length;
  return (
    <>
      <h1>Simulado compartilhado</h1>
      <p>{n} {n === 1 ? "questão" : "questões"} em {x.minutos} minutos, com correção {x.real ? "só no fim" : "na hora"}. As questões e a ordem das alternativas são as mesmas de quem enviou.</p>
      {x.faltam > 0 && <p className="faixa">{x.faltam === 1 ? "1 questão do link não existe" : `${x.faltam} questões do link não existem`} mais e ficou de fora.</p>}
      <div className="acoes-linha"><button className="botao principal" onClick={() => ir(`/simulado/${criarSessao({ modo: "personalizado", titulo: `Compartilhado de ${hoje()}`, real: x.real, minutos: x.minutos, ids: x.ids, pedido: { semente: x.semente, quantidade: n, somente: x.ids } })}`)}>Começar</button></div>
    </>
  );
}

function Montar() {
  useTitulo("Montar simulado");
  const { questoes, disciplinas, temas } = useIndice();
  const sessoes = useSessoes(), favoritas = favoritos.usar(), { lista } = avulsas.usar(), resumo = useResumo();
  const ir = useNavigate();
  const [quantidade, setQuantidade] = useState(10);
  const [marcadas, setMarcadas] = useState<string[]>([]);
  const [tema, setTema] = useState("");
  const [banca, setBanca] = useState("");
  const [desde, setDesde] = useState(0);
  const [dificuldade, setDificuldade] = useState(0);
  const [origem, setOrigem] = useState<Origem>("todas");
  const [real, setReal] = useState("treino");
  const [minutos, setMinutos] = useState("");

  const anos = useMemo(() => [...new Set(questoes.map((q) => q.ano))].sort((a, b) => b - a), [questoes]);
  const filtros = useMemo((): Omit<Pedido, "semente" | "quantidade"> => {
    const h = origem === "todas" || origem === "favoritas" ? null : historico(sessoes, lista);
    return {
      disciplinas: marcadas, temas: tema ? [tema] : [], bancas: banca ? [banca] : [],
      anos: desde ? anos.filter((a) => a >= desde) : [], dificuldades: dificuldade ? [dificuldade] : [],
      somente: origem === "favoritas" ? Object.keys(favoritas) : !h ? undefined : origem === "novas" ? questoes.filter((q) => !h.vistas.has(q.id)).map((q) => q.id) : [...(origem === "erradas" ? h.erradas : h.chutadas)],
    };
  }, [marcadas, tema, banca, desde, dificuldade, origem, sessoes, questoes, anos, favoritas, lista]);
  const livres = useMemo(() => disponiveis(questoes, filtros).length, [questoes, filtros]);
  const n = Math.min(quantidade, livres);

  const comecar = (modo: Modo, titulo: string, qtd: number, prova: boolean, f: typeof filtros, tempo = minutosPara(qtd)) => {
    const pedido: Pedido = { ...f, semente: novaSemente(), quantidade: qtd, evitar: ultimosSimulados(sessoes) };
    const { ids, avisos } = modo === "adaptativo" ? sortearAdaptativo(questoes, prioridadeDe(resumo), pedido) : sortear(questoes, disciplinas, pedido);
    ir(`/simulado/${criarSessao({ modo, titulo, real: prova, minutos: tempo, ids, avisos, pedido })}`);
  };
  const temasVisiveis = temas.filter((t) => !marcadas.length || marcadas.includes(t.disciplina));
  const alternar = (slug: string) => {
    const novas = marcadas.includes(slug) ? marcadas.filter((x) => x !== slug) : [...marcadas, slug];
    setMarcadas(novas);
    if (tema && novas.length && !novas.includes(temas.find((t) => t.slug === tema)!.disciplina)) setTema("");
  };
  return (
    <>
      <h1>Simulados</h1>
      <section className="acao">
        <h2>Simulado completo</h2>
        <p className="apoio">50 questões em 4 horas, com a divisão de disciplinas das provas recentes. Sem pausa, com correção no fim.</p>
        <button className="botao principal largo" onClick={() => comecar("cfc", `Simulado de ${hoje()}`, 50, true, {})}>Começar simulado completo</button>
      </section>
      <h2>Rápido</h2>
      <p className="apoio">De todas as disciplinas, com correção na hora.</p>
      <div className="trio">
        {[5, 10, 20].map((k) => <button key={k} className="botao contorno" onClick={() => comecar("rapido", `Rápido de ${hoje()}`, k, false, {})}>{k} questões</button>)}
      </div>
      <h2>Outros jeitos</h2>
      <details className="grupo">
        <summary>Adaptativo <span className="apoio">pelo que você erra</span></summary>
        <p className="apoio">Mais questões do que pesa na prova e você ainda erra. Quanto mais você responde, melhor ele escolhe.</p>
        <div className="trio">
          {[10, 20, 50].map((k) => <button key={k} className="botao contorno" aria-label={`${k} questões adaptativas`} onClick={() => comecar("adaptativo", `Adaptativo de ${hoje()}`, k, false, {})}>{k} questões</button>)}
        </div>
      </details>
      <details className="grupo">
        <summary>Do seu jeito <span className="apoio">escolha os filtros</span></summary>
        <form onSubmit={(e) => { e.preventDefault(); if (n) comecar("personalizado", `Personalizado de ${hoje()}`, n, real === "prova", filtros, Number(minutos) || minutosPara(n)); }}>
          <Opcoes titulo="Quantas questões" nome="qtd" valor={quantidade} aoMudar={setQuantidade} opcoes={[[5, "5"], [10, "10"], [20, "20"], [50, "50"]]} />
          <fieldset className="marcas">
            <legend>Disciplinas <span className="apoio">(nenhuma marcada: todas)</span></legend>
            {disciplinas.map((d) => <label key={d.slug}><input type="checkbox" checked={marcadas.includes(d.slug)} onChange={() => alternar(d.slug)} />{d.nome}</label>)}
          </fieldset>
          <Opcoes titulo="Correção" nome="correcao" valor={real} aoMudar={setReal} opcoes={[["treino", "Na hora"], ["prova", "Só no fim"]]} />
          <details>
            <summary>Mais filtros</summary>
            <label className="campo">Tema
              <select value={tema} onChange={(e) => setTema(e.target.value)}>
                <option value="">Todos</option>
                {disciplinas.map((d) => {
                  const ts = temasVisiveis.filter((t) => t.disciplina === d.slug);
                  return ts.length > 0 && <optgroup key={d.slug} label={d.nome}>{ts.map((t) => <option key={t.slug} value={t.slug}>{t.nome}</option>)}</optgroup>;
                })}
              </select>
            </label>
            <label className="campo">Banca
              <select value={banca} onChange={(e) => setBanca(e.target.value)}><option value="">Todas</option>{["FGV", "Consulplan", "FBC"].map((b) => <option key={b}>{b}</option>)}</select>
            </label>
            <label className="campo">Provas a partir de
              <select value={desde} onChange={(e) => setDesde(Number(e.target.value))}><option value={0}>Qualquer ano</option>{anos.map((a) => <option key={a}>{a}</option>)}</select>
            </label>
            <label className="campo">Dificuldade estimada
              <select value={dificuldade} onChange={(e) => setDificuldade(Number(e.target.value))}><option value={0}>Todas</option><option value={1}>Fácil</option><option value={2}>Média</option><option value={3}>Difícil</option></select>
            </label>
            <label className="campo">Quais questões
              <select value={origem} onChange={(e) => setOrigem(e.target.value as Origem)}>
                <option value="todas">Todas</option><option value="favoritas">Favoritas</option><option value="novas">Que ainda não respondi</option><option value="erradas">Que errei</option><option value="chutadas">Que chutei</option>
              </select>
            </label>
            <label className="campo">Tempo em minutos
              <input type="number" inputMode="numeric" min={1} max={600} placeholder={String(minutosPara(n || quantidade))} value={minutos} onChange={(e) => setMinutos(e.target.value)} />
            </label>
          </details>
          <p role="status" className="contador">
            {livres === 0 ? "Nenhuma questão com esses filtros. Tire algum para continuar."
              : `${livres.toLocaleString("pt-BR")} ${livres === 1 ? "questão disponível" : "questões disponíveis"}${livres < quantidade ? `, menos que as ${quantidade} pedidas` : ""}.`}
          </p>
          <button className="botao principal largo" disabled={!n}>{n ? `Começar com ${n} ${n === 1 ? "questão" : "questões"}` : "Começar"}</button>
        </form>
      </details>
    </>
  );
}
