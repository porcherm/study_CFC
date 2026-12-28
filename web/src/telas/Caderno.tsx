import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { useTitulo } from "../componentes/basicos.tsx";
import { Anexos, Editor, Leitura } from "../componentes/EditorCaderno.tsx";
import { Marcado } from "../componentes/QuestaoTexto.tsx";
import { caderno, criar, atualizar, hoje, pendente, normalizar, idGrifo, cores, textos } from "../dados/caderno.ts";
import { useIndice, useQuestoes, dataBR, edicaoDaQuestao } from "../dados/conteudo.ts";
import { favoritos, grifos, useResumo, type Grifo } from "../dados/estudo.ts";
import { somarDias } from "../nucleo/dias.ts";
import "../estilos/caderno.css";

function Original({ id }: { id: string }) {
  const { erro, tentarDeNovo, questoes } = useQuestoes([id]);
  const q = questoes?.get(id);
  if (erro) return <button onClick={tentarDeNovo}>Recarregar questão</button>;
  if (!q) return <p>Carregando questão…</p>;
  return (
    <details>
      <summary>Enunciado e resolução</summary>
      {q.apoio_md && <Marcado md={q.apoio_md} q={q} />}
      <Marcado md={q.enunciado_md} q={q} />
      {Object.entries(q.alternativas).map(([l, a]) => (
        <div key={l}>
          <b>{l}</b>
          <Marcado md={a} q={q} />
        </div>
      ))}
      <p>Gabarito • {q.gabarito ?? "Anulada"}</p>
      {q.comentario && <Marcado md={q.comentario.certa} q={q} />}
    </details>
  );
}
const categorias = [
  "Todas",
  "Fixadas",
  "Para revisar",
  "Agendadas",
  "Anotações",
  "Rascunhos",
  "Questões",
  "Aulas",
  "Grifos",
  "Fórmulas",
  "Pegadinhas",
  "Lixeira",
];
export function Component() {
  useTitulo("Meu Caderno");
  const { disciplinas, temas, questoes } = useIndice(),
    meta = caderno.usar(),
    notas = textos.usar(),
    marcas = grifos.usar(),
    fav = favoritos.usar();
  const porId = new Map(questoes.map((q) => [q.id, q]));
  const resultados = new Map(useResumo().eventos.map((e) => [e.id, e.certa]));
  const [url, set] = useSearchParams(),
    v = (k: string) => url.get(k) ?? "",
    id = v("id"),
    f = v("f") || "Todas";
  function mudar(dados: Record<string, string>, replace = false) {
    const p = new URLSearchParams(url);
    for (const [k, x] of Object.entries(dados))
      if (x) p.set(k, x);
      else p.delete(k);
    set(p, { replace, preventScrollReset: replace });
  }
  const [selecao, selecionar] = useState<string[]>([]);
  const gs = new Map<string, { q: string; g: Grifo }>();
  for (const [q, lista] of Object.entries(marcas)) for (const g of lista) gs.set(idGrifo(q, g), { q, g });
  const nomeD = (d: string) => disciplinas.find((a) => a.slug === d)?.nome || "Sem disciplina";
  function montar(k: string) {
    const m = meta[k] ?? {},
      gr = gs.get(k),
      origem = gr ? "q:" + gr.q : m.origem || k;
    const q = origem.startsWith("q:") ? origem.slice(2) : "",
      info = porId.get(q);
    const tema = temas.find(
      (t) => t.slug === (m.tema || info?.tema || (origem.startsWith("t:") ? origem.slice(2) : "")),
    );
    const d = m.disciplina || info?.disciplina || tema?.disciplina || "";
    const texto = notas[k] ?? "",
      tipo = gr
        ? "Grifos"
        : m.rascunho
          ? "Rascunhos"
          : q
            ? "Questões"
            : origem.startsWith("t:")
              ? "Aulas"
              : "Anotações";
    const ref = q ? "Questão " + q.split("-").at(-1) + " · " + edicaoDaQuestao(q) : tema?.nome;
    const titulo =
      m.titulo || (k.startsWith("m-") ? null : ref) || texto.split("\n")[0].slice(0, 64) || ref || "Sem título";
    return {
      k,
      m,
      gr,
      q,
      tema,
      d,
      texto,
      tipo,
      titulo,
      ref,
      origem,
      resultado: resultados.has(q) ? (resultados.get(q) ? "Acertadas" : "Erradas") : "",
    };
  }
  const lista = [...new Set([...Object.keys(notas), ...Object.keys(meta), ...gs.keys()])]
    .filter((k) =>
      k.startsWith("g:")
        ? gs.has(k)
        : k.startsWith("m-") || !!notas[k] || !!meta[k]?.titulo || !!meta[k]?.rever || meta[k]?.arquivos?.length,
    )
    .map(montar)
    .sort((a, b) => Number(!!b.m.fixa) - Number(!!a.m.fixa) || (b.m.em || 0) - (a.m.em || 0));
  const ativas = lista.filter((n) => !n.m.lixo),
    fila = ativas.filter((n) => pendente(n.m)),
    feitas = ativas.filter((n) => n.m.revista === hoje()).length;
  function grupo(c: string) {
    return lista.filter((n) =>
      c === "Lixeira"
        ? n.m.lixo
        : !n.m.lixo &&
          (c === "Todas" ||
            c === n.tipo ||
            (c === "Fixadas" && n.m.fixa) ||
            (c === "Para revisar" && pendente(n.m)) ||
            (c === "Agendadas" && n.m.rever) ||
            c === n.m.colecao + "s"),
    );
  }
  const visiveis = grupo(f).filter(
    (n) =>
      (!v("d") || v("d") === n.d) &&
      (!v("tema") || v("tema") === n.tema?.slug) &&
      (!v("ed") || v("ed") === edicaoDaQuestao(n.q)) &&
      (!v("r") || (v("r") === "Favoritas" ? n.q in fav : v("r") === n.resultado)) &&
      normalizar(
        [n.titulo, n.texto, n.gr?.g.texto, n.ref, n.tema?.nome, nomeD(n.d), n.m.etiquetas, n.m.colecao].join(" "),
      ).includes(normalizar(v("busca"))),
  );
  function nova(rascunho = false, origem?: string, texto = "") {
    mudar({
      id: criar(texto, {
        rascunho,
        origem,
        disciplina: origem ? undefined : v("d"),
        tema: origem ? undefined : v("tema"),
      }),
    });
  }
  const opcoesD = disciplinas.map((d) => (
    <option key={d.slug} value={d.slug}>
      {d.nome}
    </option>
  ));
  const opcoesT = (d: string) =>
    temas
      .filter((t) => !d || t.disciplina === d)
      .map((t) => (
        <option key={t.slug} value={t.slug}>
          {t.nome}
        </option>
      ));
  if (id) {
    const { m, gr, q, tema, d, texto, titulo, origem, ref } = montar(id);
    if (m.lixo)
      return (
        <section className="caderno">
          <h1>Lixeira</h1>
          <p>{titulo}</p>
          <button onClick={() => atualizar(id, { lixo: false })}>Restaurar</button>
          <button onClick={() => mudar({ id: "" })}>Voltar</button>
        </section>
      );
    const mudarNota = (dados: Parameters<typeof atualizar>[1]) => atualizar(id, dados);
    const voltar = () => mudar({ id: "" });
    return (
      <section className="caderno" key={id}>
        <div className="fita">
          <button onClick={voltar}>← Meu Caderno</button>
          <button aria-pressed={!!m.fixa} onClick={() => mudarNota({ fixa: !m.fixa })}>
            {m.fixa ? "Desafixar" : "Fixar"}
          </button>
          <button
            onClick={() => {
              mudarNota({ lixo: true });
              voltar();
            }}
          >
            Mover para lixeira
          </button>
        </div>
        <h1>{gr ? "Grifo" : m.rascunho ? "Rascunho" : "Anotação"}</h1>
        {q && (
          <>
            <div className="fita">
              <Link to={"/questao/" + q}>Refazer {ref}</Link>
              <Link to="/erros">Caderno de erros</Link>
            </div>
            <Original id={q} />
          </>
        )}
        {tema && <Link to={"/estudar/" + tema.disciplina + "/" + tema.slug}>Abrir aula · {tema.nome}</Link>}
        {gr && (
          <>
            <blockquote>{gr.g.texto}</blockquote>
            <select
              aria-label="Cor do grifo"
              value={gr.g.cor ?? 0}
              onChange={(e) =>
                grifos.mudar((t) => ({ ...t, [q]: t[q].map((g) => (g === gr.g ? { ...g, cor: +e.target.value } : g)) }))
              }
            >
              {cores.map((c, i) => (
                <option value={i} key={c}>
                  {c}
                </option>
              ))}
            </select>
          </>
        )}
        <input
          className="nome-nota"
          aria-label="Título da nota"
          placeholder={titulo === "Sem título" ? "Dê um título à nota" : titulo}
          value={m.titulo ?? ""}
          onChange={(e) => mudarNota({ titulo: e.target.value })}
        />
        <div className="fita">
          {!q && !origem.startsWith("t:") && (
            <>
              <select
                aria-label="Disciplina da nota"
                value={d}
                onChange={(e) => mudarNota({ disciplina: e.target.value, tema: "" })}
              >
                <option value="">Sem disciplina</option>
                {opcoesD}
              </select>
              <select
                aria-label="Tema da nota"
                value={tema?.slug ?? ""}
                onChange={(e) =>
                  mudarNota({
                    tema: e.target.value,
                    disciplina: temas.find((t) => t.slug === e.target.value)?.disciplina || d,
                  })
                }
              >
                <option value="">Sem tema</option>
                {opcoesT(d)}
              </select>
            </>
          )}
          <select aria-label="Coleção" value={m.colecao || ""} onChange={(e) => mudarNota({ colecao: e.target.value })}>
            <option value="">Sem coleção</option>
            <option>Fórmula</option>
            <option>Pegadinha</option>
          </select>
          <input
            aria-label="Etiquetas"
            placeholder="#etiquetas"
            value={m.etiquetas || ""}
            onChange={(e) => mudarNota({ etiquetas: e.target.value })}
          />
        </div>
        <Editor revisando={f === "Para revisar"} id={id} texto={texto} disciplina={d} trecho={gr?.g.texto} />
        <Anexos lista={m.arquivos ?? []} alterar={(arquivos) => mudarNota({ arquivos })} />
        <div className="fita">
          {m.rascunho && <button onClick={() => mudarNota({ rascunho: false })}>Transformar em anotação</button>}
          {(q || origem.startsWith("t:")) && (
            <button onClick={() => nova(false, origem, gr ? gr.g.texto + "\n" + texto : "")}>
              {gr ? "Transformar em anotação" : "Nova nota vinculada"}
            </button>
          )}
        </div>
        <h2>Revisar depois</h2>
        <div className="fita">
          {[1, 3, 7, 15].map((n) => (
            <button key={n} onClick={() => mudarNota({ rever: somarDias(hoje(), n) })}>
              {n === 1 ? "Amanhã" : n + " dias"}
            </button>
          ))}
          <input
            type="date"
            aria-label="Data da revisão"
            value={m.rever || ""}
            onChange={(e) => mudarNota({ rever: e.target.value })}
          />
          {pendente(m) && (
            <button
              className="botao principal"
              onClick={() => {
                mudarNota({ revista: hoje(), rever: "" });
                mudar({ id: f === "Para revisar" ? fila.find((x) => x.k !== id)?.k || "" : "" });
              }}
            >
              Concluir revisão
            </button>
          )}
        </div>
      </section>
    );
  }
  const pdf = ativas.filter((n) => selecao.includes(n.k)).sort((a, b) => nomeD(a.d).localeCompare(nomeD(b.d)));
  return (
    <section className="caderno">
      <div className="linha-topo">
        <h1>Meu Caderno</h1>
        <button className="botao principal" onClick={() => nova()}>
          + Nova anotação
        </button>
      </div>
      <div className="fita">
        <input
          type="search"
          aria-label="Buscar no caderno"
          placeholder="Buscar por texto, tema ou etiqueta"
          value={v("busca")}
          onChange={(e) => mudar({ busca: e.target.value }, true)}
        />
        <button onClick={() => nova(true)}>+ Rascunho</button>
      </div>
      {fila.length + feitas > 0 && (
        <div className="rever">
          <b>Revisão do dia</b>
          <progress value={feitas} max={feitas + fila.length} />
          {feitas} de {feitas + fila.length}
          {fila.length > 0 && (
            <button onClick={() => set({ id: fila[0].k, f: "Para revisar" })}>Continuar revisão →</button>
          )}
        </div>
      )}
      <div className="miolo">
        <nav aria-label="Categorias">
          {categorias.map((c) => (
            <button key={c} aria-pressed={c === f} onClick={() => set({ f: c })}>
              {c} <small>{grupo(c).length}</small>
            </button>
          ))}
        </nav>
        <div>
          <details>
            <summary>Filtros por disciplina, tema e prova</summary>
            <div className="fita">
              <select aria-label="Disciplina" value={v("d")} onChange={(e) => mudar({ d: e.target.value, tema: "" })}>
                <option value="">Todas as disciplinas</option>
                {opcoesD}
              </select>
              <select aria-label="Tema" value={v("tema")} onChange={(e) => mudar({ tema: e.target.value })}>
                <option value="">Todos os temas</option>
                {opcoesT(v("d"))}
              </select>
              <select aria-label="Situação" value={v("r")} onChange={(e) => mudar({ r: e.target.value })}>
                <option value="">Todas as situações</option>
                <option>Acertadas</option>
                <option>Erradas</option>
                <option>Favoritas</option>
              </select>
              <select aria-label="Edição" value={v("ed")} onChange={(e) => mudar({ ed: e.target.value })}>
                <option value="">Todas as edições</option>
                {[...new Set(ativas.filter((n) => n.q).map((n) => edicaoDaQuestao(n.q)))].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <button onClick={() => set({ f })}>Limpar filtros</button>
            </div>
          </details>
          <div className="fita">
            <h2>{f === "Todas" ? "Recentes" : f}</h2>
            {pdf.length > 0 && (
              <>
                <button onClick={() => window.print()}>Imprimir / salvar PDF ({pdf.length})</button>
                <button onClick={() => selecionar([])}>Desmarcar</button>
              </>
            )}
          </div>
          {!visiveis.length && (
            <p className="vazio-nota">
              {lista.length
                ? "Nenhum registro nesta seleção."
                : "Comece com uma anotação ou grife uma questão. Suas notas de aula também aparecem aqui."}
            </p>
          )}
          {visiveis.map(({ k, m, titulo, gr, tipo, d, texto, resultado, tema }) => (
            <article key={k}>
              <button className="abrir-nota" onClick={() => mudar({ id: k })}>
                <small>
                  {m.fixa ? "★ Fixada · " : ""}
                  {tipo} · {nomeD(d)} {tema && "· " + tema.nome}{" "}
                  {resultado && "· " + (resultado === "Erradas" ? "Errei" : "Acertei")}
                </small>
                <strong>{titulo}</strong>
                <span>
                  {gr && <mark data-cor={gr.g.cor}>{gr.g.texto}</mark>} {texto.slice(0, 160)}
                </span>
                <small>
                  {m.etiquetas} {m.em && new Date(m.em).toLocaleDateString("pt-BR")}{" "}
                  {m.rever && "· Revisar " + dataBR(m.rever)}
                </small>
              </button>
              {m.lixo ? (
                <button onClick={() => atualizar(k, { lixo: false })}>Restaurar</button>
              ) : (
                <label>
                  <input
                    type="checkbox"
                    checked={selecao.includes(k)}
                    onChange={(e) => selecionar(e.target.checked ? [...selecao, k] : selecao.filter((x) => x !== k))}
                  />{" "}
                  PDF
                </label>
              )}
            </article>
          ))}
        </div>
      </div>
      <div className="apostila">
        {pdf.map((n, i) => (
          <section key={n.k}>
            {pdf[i - 1]?.d !== n.d && <h2>{nomeD(n.d)}</h2>}
            <h3>{n.titulo}</h3>
            {n.gr && <blockquote>{n.gr.g.texto}</blockquote>}
            <Leitura texto={n.texto} />
            <Anexos lista={n.m.arquivos ?? []} />
          </section>
        ))}
      </div>
    </section>
  );
}
