import { Fragment, memo, useEffect, useState, type ReactNode } from "react";
import { urlFigura, type Questao, type TabelaDados } from "../dados/conteudo.ts";
import { blocos, textoPuro, trechos, type Trecho } from "./marcacao.ts";

/** O KaTeX só é baixado quando aparece uma fórmula. */
function Formula({ tex }: { tex: string }) {
  const [html, setHtml] = useState("");
  const [falhou, setFalhou] = useState(false);
  useEffect(() => {
    let vivo = true;
    Promise.all([import("katex"), import("katex/dist/katex.min.css")])
      .then(([k]) => vivo && setHtml(k.default.renderToString(tex, { throwOnError: false })), () => vivo && setFalhou(true));
    return () => { vivo = false; };
  }, [tex]);
  // Sem o KaTeX (rede caiu), a fórmula aparece como foi escrita.
  if (falhou) return <span className="formula">{tex}</span>;
  return html ? <span className="formula" dangerouslySetInnerHTML={{ __html: html }} /> : <span className="formula" aria-busy="true">…</span>;
}

function desenhar(ts: Trecho[]): ReactNode {
  return ts.map((t, i) => {
    if (t.tipo === "texto") return t.valor;
    if (t.tipo === "formula") return <Formula key={i} tex={t.valor} />;
    const Marca = t.tipo;
    return <Marca key={i}>{desenhar(t.filhos)}</Marca>;
  });
}

const NUMERICA = /^\(?\s*[-–]?\s*(?:R\$|US\$|\$)?\s*[-–(]?\s*\d[\d.,]*\s*%?\s*\)?$|^[-–]$/;

function Celula({ texto }: { texto: string }) {
  return texto.split("\n").map((linha, i) => <Fragment key={i}>{i > 0 && <br />}{desenhar(trechos(linha))}</Fragment>);
}

export function Tabela({ dados }: { dados: TabelaDados }) {
  if (dados.tipo === "texto_numerado")
    return (
      <div className="numerado">
        {dados.linhas.map(([n, t], i) => <p key={i}><span aria-hidden={!n || undefined}>{n}</span><span>{desenhar(trechos(t))}</span></p>)}
      </div>
    );
  const cobertas = new Set<string>();
  const mescla = new Map<string, [number, number]>();
  for (const [l, c, nl, nc] of dados.mesclas ?? []) {
    mescla.set(`${l}:${c}`, [nl, nc]);
    for (let i = l; i < l + nl; i++) for (let j = c; j < c + nc; j++) if (i !== l || j !== c) cobertas.add(`${i}:${j}`);
  }
  const linha = (celulas: string[], l: number, topo: boolean) => (
    <tr key={l}>
      {celulas.map((t, c) => {
        if (cobertas.has(`${l}:${c}`)) return null;
        const [nl, nc] = mescla.get(`${l}:${c}`) ?? [1, 1];
        const Tag = topo ? "th" : "td";
        return (
          <Tag key={c} rowSpan={nl} colSpan={nc} scope={topo ? "col" : undefined}
            className={NUMERICA.test(textoPuro(trechos(t)).trim()) ? "num" : nc > 1 && topo ? "centro" : undefined}>
            <Celula texto={t} />
          </Tag>
        );
      })}
    </tr>
  );
  const topo = dados.linhas.slice(0, dados.cabecalho);
  return (
    <div className="rola-x" tabIndex={0} role="region" aria-label="Tabela da questão">
      <table className="contabil">
        {topo.length > 0 && <thead>{topo.map((l, i) => linha(l, i, true))}</thead>}
        <tbody>{dados.linhas.slice(dados.cabecalho).map((l, i) => linha(l, i + dados.cabecalho, false))}</tbody>
      </table>
    </div>
  );
}

/** Mostra um campo da questão. As tabelas e figuras são numeradas na questão inteira. */
export const Marcado = memo(function Marcado({ md, q }: { md: string; q: Pick<Questao, "tabelas" | "figuras"> }) {
  return blocos(md).map((b, i) => {
    if (b.tipo === "paragrafo") return <p key={i}>{desenhar(b.filhos)}</p>;
    if (b.tipo === "lista") return <ul key={i}>{b.itens.map((t, k) => <li key={k}>{desenhar(t)}</li>)}</ul>;
    if (b.tipo === "tabela") return <Tabela key={i} dados={q.tabelas[b.numero - 1]} />;
    const f = q.figuras[b.numero - 1];
    return <img key={i} className="figura" src={urlFigura(f.url)} alt={f.alt} />;
  });
});
