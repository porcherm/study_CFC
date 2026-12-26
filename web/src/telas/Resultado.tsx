import { Link, Navigate, useNavigate, useParams } from "react-router";
import { Icone, Razonete, useTitulo } from "../componentes/basicos.tsx";
import { nomeCurto, useIndice } from "../dados/conteudo.ts";
import { criarSessao, minutosPara, mudarSessao, useSessao, useSessoes } from "../dados/sessoes.ts";

const pontos = (n: number) => `${n} ${n === 1 ? "ponto" : "pontos"}`;
const duracao = (seg: number) => { const m = Math.floor(seg / 60), s = Math.round(seg % 60); return m ? `${m} min ${s} s` : `${s} s`; };

export function Resultado() {
  const { id = "" } = useParams();
  const s = useSessao(id);
  const sessoes = useSessoes();
  const { disciplinas } = useIndice();
  const ir = useNavigate();
  useTitulo("Resultado");
  if (!s) return <><h1>Resultado não encontrado</h1><p><Link to="/inicio">Ir para o início</Link></p></>;
  const r = s.resultado;
  if (!r) return <Navigate to={`/simulado/${id}`} replace />;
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
      <p className={`saldo ${r.aprovado ? "verde" : "vermelho"}`}>
        <Icone nome={r.aprovado ? "certo" : "erro"} />
        <span><strong>{r.aprovado ? "Aprovado" : "Abaixo do mínimo"}: {r.saldo === 0 ? "exatamente no mínimo" : r.saldo > 0 ? `${pontos(r.saldo)} acima do mínimo` : `${r.saldo === -1 ? "faltou" : "faltaram"} ${pontos(-r.saldo)}`}</strong>
          <span className="apoio">O mínimo é {r.minimo} de {r.total}.</span></span>
      </p>
      <div className="acoes-linha">
        {erros.length > 0 && <button className="botao principal" onClick={() => rever(true)}>Revisar erros</button>}
        <button className={`botao ${erros.length ? "contorno" : "principal"}`} onClick={() => rever(false)}>Rever tudo</button>
        {erros.length > 0 && <button className="botao contorno" onClick={() => ir(`/simulado/${criarSessao({ modo: "erros", titulo: `Erros: ${s.titulo}`, real: false, minutos: minutosPara(erros.length), ids: erros })}`)}>Refazer erros</button>}
      </div>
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
