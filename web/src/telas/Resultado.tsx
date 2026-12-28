import { useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router";
import { Parecidas } from "../componentes/estudo.tsx";
import { Icone, Razonete, useTitulo } from "../componentes/basicos.tsx";
import { nomeCurto, useIndice } from "../dados/conteudo.ts";
import { criarCartoesDeQuestoes } from "../dados/estudo.ts";
import { fazerLink } from "../dados/link.ts";
import { duracao } from "./Desempenho.tsx";
import { quantos } from "./Estudar.tsx";
import { criarSessao, minutosPara, mudarSessao, useSessao, useSessoes } from "../dados/sessoes.ts";

const pontos = (n: number) => `${n} ${n === 1 ? "ponto" : "pontos"}`;

export function Resultado() {
  const { id = "" } = useParams();
  const s = useSessao(id);
  const sessoes = useSessoes();
  const { disciplinas, questoes } = useIndice(), [recado, setRecado] = useState(""), [link, setLink] = useState("");
  const ir = useNavigate();
  useTitulo("Resultado");
  if (!s) return <><h1>Resultado não encontrado</h1><p><Link to="/inicio">Ir para o início</Link></p></>;
  const r = s.resultado;
  if (!r) return <Navigate to={`/simulado/${id}`} replace />;
  const nivelamento = s.modo === "nivelamento";
  const erros = s.ids.filter((i) => ["errada", "em_branco"].includes(r.situacao[i]));
  const anuladas = s.ids.filter((i) => r.situacao[i] === "anulada").length;
  const brancas = s.ids.filter((i) => r.situacao[i] === "em_branco").length;
  const linhas = disciplinas.filter((d) => r.porDisciplina[d.slug])
    .map((d) => ({ nome: nomeCurto(d.slug), a: r.porDisciplina[d.slug].acertos, b: r.porDisciplina[d.slug].erros }))
    .sort((x, y) => y.a + y.b - x.a - x.b);
  const antes = sessoes.filter((x) => x.resultado && x.id !== s.id && x.finalizadaEm! < s.finalizadaEm! && x.modo === s.modo && x.edicao === s.edicao && x.ids.length === s.ids.length)
    .sort((a, b) => b.finalizadaEm! - a.finalizadaEm!)[0]?.resultado;
  const rever = (soErros: boolean) => {
    mudarSessao(id, () => ({ atual: soErros ? s.ids.indexOf(erros[0]) : 0 }));
    ir(`/simulado/${id}${soErros ? "?so=erros" : ""}`);
  };
  return (
    <>
      <h1>{s.titulo}</h1>
      <Razonete esquerda="Acertos" direita="Erros" linhas={linhas} />
      {nivelamento ? <p>Este é o seu ponto de partida. O plano dá mais tempo ao que você errou.</p> : (
        <p className={`saldo ${r.aprovado ? "verde" : "vermelho"}`}>
          <Icone nome={r.aprovado ? "certo" : "erro"} />
          <span><strong>{r.aprovado ? "Aprovado" : "Abaixo do mínimo"}: {r.saldo === 0 ? "exatamente no mínimo" : r.saldo > 0 ? `${pontos(r.saldo)} acima do mínimo` : `${r.saldo === -1 ? "faltou" : "faltaram"} ${pontos(-r.saldo)}`}</strong>
            <span className="apoio">O mínimo é {r.minimo} de {r.total}.</span></span>
          {r.aprovado && <span className="carimbo" aria-hidden="true">Aprovado</span>}
        </p>
      )}
      <div className="acoes-linha">
        {nivelamento && <Link className="botao principal" to="/inicio">Ver o que estudar hoje</Link>}
        <button className={`botao ${nivelamento ? "contorno" : "principal"}`} onClick={() => rever(erros.length > 0)}>{erros.length ? "Revisar erros" : "Rever tudo"}</button>
      </div>
      <details>
        <summary>Mais opções</summary>
        <div className="acoes-linha">
          {erros.length > 0 && <button className="botao contorno" onClick={() => rever(false)}>Rever tudo</button>}
          {erros.length > 0 && <button className="botao contorno" onClick={() => ir(`/simulado/${criarSessao({ modo: "erros", titulo: `Erros: ${s.titulo}`, real: false, minutos: minutosPara(erros.length), ids: erros })}`)}>Refazer erros</button>}
          {erros.length > 0 && <button className="botao contorno" onClick={() => {
            const tema = new Map(questoes.map((q) => [q.id, q.tema])), n = criarCartoesDeQuestoes(erros, (x) => tema.get(x));
            setRecado(n ? `${quantos(n, "cartão criado", "cartões criados")}. Já dá para revisar em Cartões.` : "Esses erros já têm cartão.");
          }}>Criar cartões dos erros</button>}
          {s.modo !== "oficial" && <button className="botao contorno" onClick={async () => {
            const l = fazerLink(s, location.origin);
            setLink(l);
            try { await navigator.clipboard.writeText(l); setRecado("Link copiado. Quem abrir faz o mesmo simulado."); } catch { setRecado("Copie o link abaixo."); }
          }}>Compartilhar simulado</button>}
          <Link className="botao contorno" to={`/simulado/${id}/imprimir`}>Imprimir ou salvar em PDF</Link>
        </div>
      </details>
      <p role="status">{recado}</p>
      {link && <label className="campo">Link do simulado<input readOnly value={link} onFocus={(e) => e.target.select()} /></label>}
      {erros.some((i) => r.situacao[i] === "errada") && <p className="apoio">O que você errou foi para o <Link to="/erros">caderno de erros</Link>. Marque o motivo de cada um ao revisar.</p>}
      {r.aprovado && (s.modo === "oficial" || s.modo === "cfc") && <p>Passou no exame de verdade? Veja o caminho <Link to="/carteirinha">do exame à carteirinha</Link>.</p>}
      {s.modo === "trilha" && s.pedido?.temas?.[0] && <p><Link to={`/estudar/${questoes.find((q) => q.id === s.ids[0])?.disciplina}/${s.pedido.temas[0]}`}>Voltar ao tema</Link></p>}
      <Parecidas erradas={erros} />
      <h2>Detalhes</h2>
      <dl className="detalhes">
        <div><dt>Tempo médio por questão</dt><dd>{duracao(r.segundos / r.total)}</dd></div>
        {r.chutes > 0 && <div><dt>Chutes certos</dt><dd>{r.acertosPorChute} de {r.chutes}</dd></div>}
        {brancas > 0 && <div><dt>Em branco</dt><dd>{brancas}</dd></div>}
        {anuladas > 0 && <div><dt>Anuladas, com ponto garantido</dt><dd>{anuladas}</dd></div>}
        {antes && <div><dt>Tentativa anterior</dt><dd>{antes.nota} de {antes.total}</dd></div>}
      </dl>
    </>
  );
}
