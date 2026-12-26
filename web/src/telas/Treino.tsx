import { useState, type ReactNode } from "react";
import { Link, useParams } from "react-router";
import { Icone, Opcoes, useTitulo } from "../componentes/basicos.tsx";
import { Lancamento } from "../componentes/estudo.tsx";
import { novaSemente } from "../dados/sessoes.ts";
import { centavos, reais } from "../nucleo/dinheiro.ts";
import {
  amortizar, balancete, CONTAS, custoVolumeLucro, efeito, fatoAvulso, GRUPOS, LIMITES, mediaMovel, mesDeEmpresa, mesmoSaldo, movimentos, peps, saldos, totalDo,
  type Conta, type Grupo, type Partida,
} from "../nucleo/treino.ts";

const FERRAMENTAS: Record<string, [nome: string, sobre: string, tela: () => ReactNode]> = {
  razonete: ["Razonetes", "Lance o primeiro mês de uma empresa e confira os saldos", Razonetes],
  lancamentos: ["Lançamentos", "Um fato por vez, com o efeito no patrimônio", Lancamentos],
  balancete: ["Balancete, BP e DRE", "Ponha cada conta no grupo certo e feche as demonstrações", BalanceteTela],
  estoques: ["Estoques", "PEPS e média móvel lado a lado", Estoques],
  cvl: ["Custo, volume e lucro", "Mude preço, custos e volume e veja o ponto de equilíbrio", CustoVolume],
  amortizacao: ["Amortização", "Tabela completa em Price e SAC", Amortizacao],
};

export function Treinos() {
  useTitulo("Treino prático");
  return (
    <>
      <p><Link to="/estudar">Estudar</Link></p>
      <h1>Treino prático</h1>
      <p className="apoio">Os valores mudam a cada exercício.</p>
      <ul className="pautado">{Object.entries(FERRAMENTAS).map(([k, [nome, sobre]]) => <li key={k}><Link className="registro" to={`/treino/${k}`}><span><b>{nome}</b><span className="apoio">{sobre}</span></span><Icone nome="seta" /></Link></li>)}</ul>
    </>
  );
}
export function Treino() {
  const { ferramenta = "" } = useParams(), f = Object.hasOwn(FERRAMENTAS, ferramenta) ? FERRAMENTAS[ferramenta] : undefined;
  useTitulo(f?.[0] ?? "Treino não encontrado");
  if (!f) return <><h1>Treino não encontrado</h1><p><Link to="/treino">Ver os treinos</Link></p></>;
  const Tela = f[2];
  return <><p><Link to="/treino">Treino prático</Link></p><h1>{f[0]}</h1><Tela key={ferramenta} /></>;
}

const Certo = ({ sim, children }: { sim: boolean; children: ReactNode }) => <span className={`veredito-linha ${sim ? "verde" : "vermelho"}`}><Icone nome={sim ? "certo" : "erro"} />{children}</span>;
const Outro = ({ aoTocar }: { aoTocar: () => void }) => <button type="button" className="botao contorno" onClick={aoTocar}>Novo exercício</button>;
/** Campo de dinheiro. Com `certo`, mostra se a resposta bate e, se não, o valor certo. */
function Valor({ nome, valor, aoMudar, certo }: { nome: string; valor: string; aoMudar: (v: string) => void; certo?: number | null }) {
  const bate = certo != null && centavos(valor) === certo;
  return (
    <div>
      <label className="campo">{nome}<input inputMode="decimal" placeholder="0,00" value={valor} readOnly={certo != null} onChange={(e) => aoMudar(e.target.value)} /></label>
      {certo != null && <Certo sim={bate}>{bate ? "Certo" : `Era ${reais(certo)}`}</Certo>}
    </div>
  );
}

/** Uma partida por vez: conta, lado e valor. */
function NovaPartida({ aoLancar }: { aoLancar: (p: Partida) => void }) {
  const [conta, setConta] = useState(""), [lado, setLado] = useState<"D" | "C">("D"), [valor, setValor] = useState(""), [erro, setErro] = useState("");
  return (
    <form className="partida" onSubmit={(e) => {
      e.preventDefault();
      const v = centavos(valor);
      if (!conta) return setErro("Escolha a conta.");
      if (v === null || v <= 0) return setErro("Escreva um valor maior que zero, como 1.000,00.");
      aoLancar({ conta: conta as Conta, lado, valor: v });
      setConta(""); setValor(""); setErro("");
    }}>
      <label className="campo">Conta<select value={conta} onChange={(e) => setConta(e.target.value)}><option value="">Escolha</option>{Object.keys(CONTAS).map((c) => <option key={c}>{c}</option>)}</select></label>
      <Opcoes titulo="Lado" nome="lado" valor={lado} aoMudar={setLado} opcoes={[["D", "Débito"], ["C", "Crédito"]]} />
      <label className="campo">Valor<input inputMode="decimal" placeholder="0,00" value={valor} onChange={(e) => setValor(e.target.value)} /></label>
      <p role="alert" className="vermelho">{erro}</p>
      <button className="botao contorno largo">Lançar</button>
    </form>
  );
}
const emLados = (ps: readonly Partida[]) => {
  const lado = (l: "D" | "C") => ps.filter((p) => p.lado === l).map((p): [string, string] => [p.conta, reais(p.valor)]);
  return { debito: lado("D"), credito: lado("C") };
};
function Somas({ ps }: { ps: readonly Partida[] }) {
  const d = totalDo("D", ps), c = totalDo("C", ps);
  return <p role="status" className="apoio">Débitos {reais(d)} e créditos {reais(c)}. {d === c ? "Os dois lados fecham." : `Diferença de ${reais(Math.abs(d - c))}.`}</p>;
}

function Lancamentos() {
  const [semente, setSemente] = useState(novaSemente), [ps, setPs] = useState<Partida[]>([]), [conferido, setConferido] = useState(false);
  const fato = fatoAvulso(semente), certo = mesmoSaldo(ps, fato.partidas), e = efeito(fato.partidas);
  return (
    <>
      <p className="faixa fato">{fato.texto}</p>
      {ps.length > 0 && <><Lancamento {...emLados(ps)} />{!conferido && <Somas ps={ps} />}</>}
      {conferido ? (
        <div role="status">
          <p><Certo sim={certo}>{certo ? "Lançamento certo" : "O lançamento certo é este:"}</Certo></p>
          {!certo && <Lancamento {...emLados(fato.partidas)} />}
          <h2>Efeito no patrimônio</h2>
          <dl className="detalhes">{([["Ativo", e.ativo], ["Passivo", e.passivo], ["Patrimônio líquido", e.pl]] as const).map(([n, v]) => <div key={n}><dt>{n}</dt><dd>{v ? `${v > 0 ? "+" : ""}${reais(v)}` : "não muda"}</dd></div>)}</dl>
          <p className="apoio">{e.pl > 0 && fato.partidas.some((p) => CONTAS[p.conta] === "dre") ? "O resultado do período aumenta o patrimônio líquido." : e.pl < 0 && fato.partidas.some((p) => CONTAS[p.conta] === "dre") ? "A despesa reduz o patrimônio líquido." : e.pl ? "O patrimônio líquido muda sem passar pelo resultado." : "Fato permutativo: o patrimônio líquido fica igual."}</p>
        </div>
      ) : <NovaPartida key={semente} aoLancar={(p) => setPs([...ps, p])} />}
      <div className="acoes-linha">
        {!conferido && <button className="botao principal" disabled={!ps.length} onClick={() => setConferido(true)}>Conferir</button>}
        {!conferido && ps.length > 0 && <button className="botao contorno" onClick={() => setPs(ps.slice(0, -1))}>Desfazer</button>}
        <Outro aoTocar={() => { setSemente(novaSemente()); setPs([]); setConferido(false); }} />
      </div>
    </>
  );
}

/** Conta em T com os lançamentos e o saldo do lado certo. */
function ContaT({ conta, ps, certo }: { conta: Conta; ps: readonly Partida[]; certo?: number }) {
  const de = (l: "D" | "C") => ps.filter((p) => p.lado === l), d = de("D"), c = de("C"), saldo = totalDo("D", ps) - totalDo("C", ps);
  const lado = (v: number) => (v ? `${reais(Math.abs(v))} ${v > 0 ? "devedor" : "credor"}` : "zero");
  return (
    <div className="conta-t">
      <table>
        <caption>{conta}</caption>
        <thead className="so-leitor"><tr><th scope="col">Débito</th><th scope="col">Crédito</th></tr></thead>
        <tbody>{Array.from({ length: Math.max(1, d.length, c.length) }, (_, i) => <tr key={i}><td>{d[i] && <span>{reais(d[i].valor)}</span>}</td><td>{c[i] && <span>{reais(c[i].valor)}</span>}</td></tr>)}</tbody>
        <tfoot><tr><td>{saldo > 0 && reais(saldo)}</td><td>{saldo < 0 && reais(-saldo)}</td></tr></tfoot>
      </table>
      {certo !== undefined && <Certo sim={certo === saldo}>{certo === saldo ? "Saldo certo" : `Era ${lado(certo)}`}</Certo>}
    </div>
  );
}
function Razonetes() {
  const [semente, setSemente] = useState(novaSemente), [ps, setPs] = useState<Partida[]>([]), [conferido, setConferido] = useState(false);
  const fatos = mesDeEmpresa(semente), certas = saldos(fatos.flatMap((f) => f.partidas)), bate = mesmoSaldo(ps, fatos.flatMap((f) => f.partidas));
  const contas = [...new Set([...ps.map((p) => p.conta), ...(conferido ? certas.keys() : [])])];
  return (
    <>
      <p className="apoio">Lance os fatos nas contas. O saldo de cada T aparece embaixo, do lado que for maior.</p>
      <ol className="fatos">{fatos.map((f) => <li key={f.texto}>{f.texto}</li>)}</ol>
      {conferido && <p role="status"><Certo sim={bate}>{bate ? "Todos os saldos estão certos" : "Há saldos para corrigir"}</Certo></p>}
      {contas.length > 0 && <div className="contas-t">{contas.map((c) => <ContaT key={c} conta={c} ps={ps.filter((p) => p.conta === c)} certo={conferido ? certas.get(c) ?? 0 : undefined} />)}</div>}
      {ps.length > 0 && <Somas ps={ps} />}
      {!conferido && <NovaPartida key={semente} aoLancar={(p) => setPs([...ps, p])} />}
      <div className="acoes-linha">
        {conferido ? !bate && <button className="botao principal" onClick={() => setConferido(false)}>Corrigir</button> : <button className="botao principal" disabled={!ps.length} onClick={() => setConferido(true)}>Conferir saldos</button>}
        {!conferido && ps.length > 0 && <button className="botao contorno" onClick={() => setPs(ps.slice(0, -1))}>Desfazer</button>}
        <Outro aoTocar={() => { setSemente(novaSemente()); setPs([]); setConferido(false); }} />
      </div>
      {conferido && !bate && <details><summary>Ver os lançamentos certos</summary>{fatos.map((f) => <div key={f.texto}><p className="apoio">{f.texto}</p><Lancamento {...emLados(f.partidas)} /></div>)}</details>}
    </>
  );
}

function BalanceteTela() {
  const [semente, setSemente] = useState(novaSemente), b = balancete(semente);
  const [onde, setOnde] = useState<Partial<Record<Conta, Grupo>>>({}), [pega, setPega] = useState<Conta | null>(null), [conferido, setConferido] = useState(false);
  const [totais, setTotais] = useState({ lucro: "", ativo: "", passivo: "" });
  const soltas = b.contas.filter(([c]) => !onde[c]), errados = b.contas.filter(([c]) => onde[c] !== CONTAS[c]).length;
  const por = (g: Grupo, c = pega) => { if (c && !conferido) { setOnde({ ...onde, [c]: g }); setPega(null); } };
  const conta = ([c, v]: [Conta, number]) => (
    <li key={c} draggable={!conferido} onDragStart={(e) => e.dataTransfer.setData("text/plain", c)}>
      <button type="button" className="conta" aria-pressed={pega === c} disabled={conferido} onClick={() => setPega(pega === c ? null : c)}>
        <span>{c}</span><b>{reais(Math.abs(v))} {v > 0 ? "D" : "C"}</b>
      </button>
      {conferido && onde[c] !== CONTAS[c] && <Certo sim={false}>{`Vai em ${GRUPOS.find(([g]) => g === CONTAS[c])![1]}`}</Certo>}
    </li>
  );
  return (
    <>
      <p className="apoio">Arraste cada conta para o grupo dela. Ou toque na conta e depois no grupo. D é saldo devedor e C, credor.</p>
      <div className="mesa">
      {soltas.length > 0 && <section><h2>Balancete</h2><ul className="contas">{soltas.map(conta)}</ul></section>}
      <div className="grupos">
        {GRUPOS.map(([g, nome]) => (
          <section key={g} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const c = e.dataTransfer.getData("text/plain"); if (Object.hasOwn(CONTAS, c)) por(g, c as Conta); }}>
            <button type="button" className="botao contorno largo" disabled={!pega} onClick={() => por(g)}>{pega ? `Pôr em ${nome}` : nome}</button>
            <ul className="contas">{b.contas.filter(([c]) => onde[c] === g).map(conta)}</ul>
          </section>
        ))}
      </div>
      </div>
      {!soltas.length && (
        <>
          <h2>Feche as demonstrações</h2>
          <p className="apoio">Conta retificadora diminui o grupo dela. O resultado do período entra no patrimônio líquido. Prejuízo leva sinal de menos.</p>
          <Valor nome="Resultado do período" valor={totais.lucro} aoMudar={(v) => setTotais({ ...totais, lucro: v })} certo={conferido ? b.lucro : null} />
          <Valor nome="Total do ativo" valor={totais.ativo} aoMudar={(v) => setTotais({ ...totais, ativo: v })} certo={conferido ? b.total : null} />
          <Valor nome="Total do passivo e do patrimônio líquido" valor={totais.passivo} aoMudar={(v) => setTotais({ ...totais, passivo: v })} certo={conferido ? b.total : null} />
        </>
      )}
      <p role="status">{conferido && <Certo sim={!errados}>{errados ? `${errados} ${errados === 1 ? "conta no grupo errado" : "contas no grupo errado"}` : "Todas as contas no grupo certo"}</Certo>}</p>
      <div className="acoes-linha">
        {!conferido && <button className="botao principal" disabled={soltas.length > 0} onClick={() => { setConferido(true); setPega(null); }}>{soltas.length ? `Faltam ${soltas.length} contas`.replace("Faltam 1 contas", "Falta 1 conta") : "Conferir"}</button>}
        <Outro aoTocar={() => { setSemente(novaSemente()); setOnde({}); setPega(null); setConferido(false); setTotais({ lucro: "", ativo: "", passivo: "" }); }} />
      </div>
    </>
  );
}

function Estoques() {
  const [semente, setSemente] = useState(novaSemente), [passo, setPasso] = useState(0), [conferida, setConferida] = useState(false);
  const [r, setR] = useState<Record<string, string>>({}), ms = movimentos(semente), lados = [["PEPS", peps(ms)], ["Média móvel", mediaMovel(ms)]] as const;
  const m = ms[passo], feitas = passo + (conferida ? 1 : 0), texto = (x: typeof m) => `${x.tipo === "compra" ? "Compra" : "Venda"} de ${x.quantidade} un.${x.unitario ? ` a R$ ${reais(x.unitario)}` : ""}`;
  return (
    <>
      <p className="apoio">O estoque começa vazio. Preencha uma linha de cada vez, nos dois métodos.</p>
      {feitas > 0 && (
        <div className="rola-x" tabIndex={0} role="region" aria-label="Ficha de estoque">
          <table className="contabil estoque">
            <thead><tr><th scope="col" rowSpan={2}>Movimento</th>{lados.map(([n]) => <th key={n} scope="colgroup" colSpan={2} className="centro">{n}</th>)}</tr>
              <tr>{lados.map(([n]) => [<th key={`${n}c`} scope="col" className="num">CMV</th>, <th key={`${n}s`} scope="col" className="num">Saldo</th>])}</tr></thead>
            <tbody>{ms.slice(0, feitas).map((x, i) => <tr key={i}><td>{texto(x)}</td>{lados.map(([n, ls]) => [<td key={`${n}c`} className="num">{ls[i].custo ? reais(ls[i].custo) : "–"}</td>, <td key={`${n}s`} className="num">{reais(ls[i].saldo)}</td>])}</tr>)}</tbody>
          </table>
        </div>
      )}
      <h2>{passo + 1}. {texto(m)}</h2>
      <div className="lado-a-lado">
        {lados.map(([n, ls]) => (
          <section key={n} aria-label={n}>
            <h3>{n}</h3>
            {(m.tipo === "venda" ? ["custo", "saldo"] as const : ["saldo"] as const).map((k) => <Valor key={k} nome={k === "custo" ? "Custo da venda" : "Saldo em estoque"} valor={r[`${n}${k}`] ?? ""} aoMudar={(v) => setR({ ...r, [`${n}${k}`]: v })} certo={conferida ? ls[passo][k] : null} />)}
            {conferida && <p className="apoio">Ficam {ls[passo].camadas.map(([q, u]) => `${q} un. a ${reais(u)}`).join(" e ")}.</p>}
          </section>
        ))}
      </div>
      <div className="acoes-linha">
        {!conferida ? <button className="botao principal" onClick={() => setConferida(true)}>Conferir linha</button>
          : passo < ms.length - 1 && <button className="botao principal" onClick={() => { setPasso(passo + 1); setConferida(false); setR({}); }}>Próxima linha</button>}
        <Outro aoTocar={() => { setSemente(novaSemente()); setPasso(0); setConferida(false); setR({}); }} />
      </div>
      {conferida && passo === ms.length - 1 && <p className="apoio">Com os preços subindo, o PEPS deixa no estoque as compras mais caras. Por isso o custo vendido é menor e o lucro, maior.</p>}
    </>
  );
}

function CustoVolume() {
  const [v, setV] = useState({ preco: 5000, variavel: 3000, fixos: 4_000_000, volume: 2500 }), c = custoVolumeLucro(v);
  const controles = [["preco", "Preço de venda", 1000, 20_000, 100], ["variavel", "Custo e despesa variável por unidade", 0, 20_000, 100], ["fixos", "Custos e despesas fixos", 0, 20_000_000, 100_000], ["volume", "Volume vendido", 0, 10_000, 50]] as const;
  const un = (n: number) => `${n.toLocaleString("pt-BR")} un.`;
  return (
    <>
      {controles.map(([k, nome, min, max, step]) => (
        <div key={k} className="controle"><label htmlFor={k}>{nome}</label><output htmlFor={k}>{k === "volume" ? un(v[k]) : `R$ ${reais(v[k])}`}</output>
          <input id={k} type="range" min={min} max={max} step={step} value={v[k]} aria-valuetext={k === "volume" ? un(v[k]) : `R$ ${reais(v[k])}`} onChange={(e) => setV({ ...v, [k]: Number(e.target.value) })} />
        </div>
      ))}
      <section className="acao" aria-live="polite">
        <h2>{c.equilibrio === null ? "Não há ponto de equilíbrio" : `Equilíbrio em ${un(c.equilibrio)}`}</h2>
        <p className="apoio">{c.equilibrio === null ? "Cada unidade vendida não deixa margem. Aumente o preço ou reduza o custo variável."
          : c.seguranca === null ? `Faltam ${un(c.equilibrio - v.volume)} para não ter prejuízo.` : `O volume pode cair ${un(c.seguranca)} antes de dar prejuízo.`}</p>
      </section>
      <dl className="detalhes">
        <div><dt>Margem de contribuição por unidade</dt><dd>R$ {reais(c.unitaria)}</dd></div>
        <div><dt>Margem sobre o preço</dt><dd>{reais(c.margem)}%</dd></div>
        <div><dt>Margem de contribuição total</dt><dd>R$ {reais(c.total)}</dd></div>
        {c.receitaDeEquilibrio !== null && <div><dt>Receita no ponto de equilíbrio</dt><dd>R$ {reais(c.receitaDeEquilibrio)}</dd></div>}
        <div><dt>{c.lucro < 0 ? "Prejuízo" : "Lucro"}</dt><dd className={c.lucro < 0 ? "vermelho" : "verde"}>R$ {reais(Math.abs(c.lucro))}</dd></div>
      </dl>
      <p className="apoio">Equilíbrio = custos fixos ÷ margem por unidade, arredondado para a próxima unidade inteira. A receita usa o valor exato.</p>
    </>
  );
}

function Amortizacao() {
  const [sistema, setSistema] = useState<"price" | "sac">("price"), [valor, setValor] = useState("10.000,00"), [taxa, setTaxa] = useState("1"), [n, setN] = useState("12");
  const v = centavos(valor), t = v !== null && /^\d+$/.test(n.trim()) ? amortizar(sistema, v, taxa, Number(n)) : null, soma = (k: "parcela" | "juros") => reais(t!.reduce((s, p) => s + p[k], 0));
  return (
    <>
      <Opcoes titulo="Sistema" nome="sistema" valor={sistema} aoMudar={setSistema} opcoes={[["price", "Price"], ["sac", "SAC"]]} />
      <p className="apoio">{sistema === "price" ? "Prestação igual; os juros caem e a amortização sobe." : "Amortização igual; os juros e a prestação caem."}</p>
      <label className="campo">Valor financiado<input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} /></label>
      <div className="lado-a-lado">
        <label className="campo">Taxa ao mês, em %<input inputMode="decimal" value={taxa} onChange={(e) => setTaxa(e.target.value)} /></label>
        <label className="campo">Meses<input inputMode="numeric" value={n} onChange={(e) => setN(e.target.value)} /></label>
      </div>
      {!t ? <p role="alert" className="faixa">Preencha um valor positivo, taxa de 0 a {LIMITES.taxa}% e prazo de 1 a {LIMITES.meses} meses.</p> : (
        <>
          <dl className="detalhes"><div><dt>Primeira prestação</dt><dd>R$ {reais(t[0].parcela)}</dd></div><div><dt>Última prestação</dt><dd>R$ {reais(t.at(-1)!.parcela)}</dd></div><div><dt>Total de juros</dt><dd>R$ {soma("juros")}</dd></div><div><dt>Total pago</dt><dd>R$ {soma("parcela")}</dd></div></dl>
          <div className="rola-x" tabIndex={0} role="region" aria-label="Tabela de amortização">
            <table className="contabil"><thead><tr><th scope="col">Mês</th>{["Prestação", "Juros", "Amortização", "Saldo"].map((x) => <th key={x} scope="col" className="num">{x}</th>)}</tr></thead>
              <tbody>{t.map((p, i) => <tr key={i}><td>{i + 1}</td>{[p.parcela, p.juros, p.amortizacao, p.saldo].map((x, k) => <td key={k} className="num">{reais(x)}</td>)}</tr>)}</tbody></table>
          </div>
          <p className="apoio">Cada valor é arredondado para centavos só ao mostrar. Somas podem diferir em centavos.</p>
        </>
      )}
    </>
  );
}
