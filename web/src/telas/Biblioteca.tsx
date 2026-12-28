import { fonteWeb } from "../nucleo/links.ts";
import { useDeferredValue, useState } from "react";
import { Link } from "react-router";
import { Opcoes, useTitulo } from "../componentes/basicos.tsx";
import { SeloIA, Texto } from "../componentes/estudo.tsx";
import { procurar, semMarcas } from "../dados/busca.ts";
import { dataBR, useConteudoDeEstudo, useIndice } from "../dados/conteudo.ts";
import { useCartoes } from "../dados/estudo.ts";
import { quantos } from "./Estudar.tsx";

export function Biblioteca() {
  useTitulo("Biblioteca");
  const { glossario, normas } = useConteudoDeEstudo(), { disciplinas, temas } = useIndice(), cartoes = useCartoes();
  const [aba, setAba] = useState("formulas"), [busca, setBusca] = useState(""), acha = procurar(useDeferredValue(busca));
  const formulas = cartoes.filter((c) => c.tipo === "formula" && !c.id.startsWith("m-") && acha(`${semMarcas(c.frente)} ${semMarcas(c.verso)} ${temas.find((t) => t.slug === c.tema)?.nome}`));
  const termos = glossario.filter((g) => acha(`${g.termo} ${g.texto}`)), achadas = normas.normas.filter((n) => acha(`${n.nome} ${n.assunto}`));
  const n = { formulas: formulas.length, glossario: termos.length, normas: achadas.length }[aba]!;
  return (
    <>
      <p><Link to="/estudar">Estudar</Link></p>
      <h1>Biblioteca</h1>
      <Opcoes titulo="O que consultar" nome="aba" valor={aba} aoMudar={setAba} opcoes={[["formulas", "Fórmulas"], ["glossario", "Glossário"], ["normas", "Normas"]]} />
      <label className="campo">Buscar<input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} /></label>
      <p role="status" className="contador apoio">{n ? quantos(n, "resultado", "resultados") : "Nada encontrado. Tente outra palavra."}</p>
      {aba !== "normas" && <SeloIA />}
      {aba === "formulas" && disciplinas.map((d) => {
        const fs = formulas.filter((f) => f.baralho === d.slug);
        return fs.length > 0 && (
          <section key={d.slug}>
            <h2>{d.nome}</h2>
            <dl className="verbetes">{fs.map((f) => <div key={f.id}><dt><Texto md={f.frente} /></dt><dd><Texto md={f.verso} />{f.tema && <Link className="apoio" to={`/estudar/${d.slug}/${f.tema}`}>{temas.find((t) => t.slug === f.tema)?.nome}</Link>}</dd></div>)}</dl>
          </section>
        );
      })}
      {aba === "glossario" && <dl className="verbetes">{termos.map((g) => <div key={g.termo}><dt>{g.termo}</dt><dd><Texto md={g.texto} /></dd></div>)}</dl>}
      {aba === "normas" && (
        <>
          <p className="apoio">Links oficiais conferidos em {dataBR(normas.consultado_em)}. Confira na página se há revisão mais nova.</p>
          <ul className="pautado">{achadas.map((x) => <li key={x.nome} className="registro"><span><b><a href={fonteWeb(x.url)}>{x.nome}{x.versao && ` (${x.versao})`}</a></b><span className="apoio">{x.assunto}</span></span></li>)}</ul>
        </>
      )}
    </>
  );
}
