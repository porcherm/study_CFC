import { useMemo, useRef, useState } from "react";
import { marked } from "marked";
import DOMPurify from "dompurify";
import katex from "katex";
import "katex/dist/katex.min.css";
import { guardado, useFalhaAoSalvar } from "../dados/guardado.ts";
import { atualizar, escrever, registrar, historico, type Arquivo } from "../dados/caderno.ts";
import { proprios } from "../dados/estudo.ts";
import { novoId } from "../dados/baralhos.ts";
import { useConta } from "../dados/conta.ts";

const modelos: Record<string, string[]> = {
  "Resumo de aula": ["Conceito", "Pontos importantes", "Exemplos"],
  Fórmula: ["Fórmula", "Variáveis", "Aplicação", "Exemplo"],
  "Questão comentada": ["Meu raciocínio", "Onde errei", "Solução correta"],
  Pegadinha: ["O que confunde", "Como identificar"],
  "Lançamento contábil": ["Débito", "Crédito", "Valor", "Histórico"],
  "Norma contábil": ["Referência", "Interpretação", "Exemplo"],
  Dúvida: ["Pergunta", "Contexto", "Resposta"],
  "Revisão pré-prova": ["Tópicos essenciais", "Checklist\n\n- [ ] Revisar"],
};
const botoes = [
  ["Negrito", "**", "**"],
  ["Itálico", "_", "_"],
  ["Sublinhar", "<u>", "</u>"],
  ["Grifar", "<mark>", "</mark>"],
  ["Título", "\n## ", ""],
  ["Lista", "\n- ", ""],
  ["Checklist", "\n- [ ] ", ""],
  ["Tabela", "\n\n| Conta | Valor |\n| --- | ---: |\n| ", " | 0 |\n\n"],
  ["Fórmula", "$", "$"],
];
export function Leitura({ texto, alterar }: { texto: string; alterar?: (t: string) => void }) {
  const html = useMemo(() => {
    const formulas: string[] = [];
    const md = texto.replace(
      /(?<![\w$])\$([^\s$][^$\n]*?)\$/g,
      (_, f) => "CFCFORMULA" + (formulas.push(f) - 1) + "FIM",
    );
    let indice = 0;
    const limpo = DOMPurify.sanitize(marked.parse(md, { async: false, breaks: true }), {
      ALLOWED_TAGS: [
        "p",
        "h1",
        "h2",
        "h3",
        "h4",
        "strong",
        "b",
        "em",
        "i",
        "u",
        "mark",
        "ul",
        "ol",
        "li",
        "table",
        "thead",
        "tbody",
        "tr",
        "th",
        "td",
        "br",
        "hr",
        "blockquote",
        "pre",
        "code",
        "del",
        "input",
      ],
      ALLOWED_ATTR: ["checked"],
      ALLOW_DATA_ATTR: false,
      ALLOW_ARIA_ATTR: false,
      FORCE_BODY: true,
    }).replace(/<input[^>]*>/gi, (t) => {
      const ativo = t.includes("checked");
      return (
        '<input type="checkbox" aria-label="Tarefa ' +
        ++indice +
        '" ' +
        (ativo ? "checked" : "") +
        (!alterar ? " disabled" : "") +
        ">"
      );
    });
    return limpo.replace(/CFCFORMULA(\d+)FIM/g, (s, i) =>
      formulas[i] ? katex.renderToString(formulas[i], { throwOnError: false, maxSize: 10, maxExpand: 200 }) : s,
    );
  }, [texto, !!alterar]);
  return (
    <div
      className="leitura-nota"
      onClick={(e) => {
        const alvo = e.target;
        if (!alterar || !(alvo instanceof HTMLInputElement)) return;
        const alvoIndice = Array.from(e.currentTarget.querySelectorAll("input")).indexOf(alvo);
        let i = 0;
        alterar(
          texto.replace(/^(\s*[-*+] )\[[ xX]\]/gm, (marca, inicio) =>
            i++ === alvoIndice ? inicio + (alvo.checked ? "[x]" : "[ ]") : marca,
          ),
        );
      }}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
const arquivos = new Map<string, ReturnType<typeof guardado<{ url: string }>>>();
function arquivo(id: string) {
  if (!arquivos.has(id)) arquivos.set(id, guardado("anexo-" + id, { url: "" }));
  return arquivos.get(id)!;
}
function Anexo({ a }: { a: Arquivo }) {
  const { url } = arquivo(a.id).usar();
  if (!/^data:[\w.+/-]*;base64,/.test(url)) return <span>Arquivo indisponível • {a.nome}</span>;
  return (
    <a href={url} download={a.nome}>
      {/^data:image\/(png|jpeg|webp);/.test(url) && <img src={url} alt={a.nome} />}
      {a.nome}
    </a>
  );
}
export function Anexos({ lista, alterar }: { lista: Arquivo[]; alterar?: (a: Arquivo[]) => void }) {
  const [desenhar, setDesenhar] = useState(false),
    canvas = useRef<HTMLCanvasElement>(null);
  function anexar(nome: string, url: string) {
    if (url.length > 800100) {
      alert("Escolha um arquivo de até 600 KB.");
      return false;
    }
    const id = crypto.randomUUID();
    arquivo(id).mudar(() => ({ url }));
    if (!localStorage.getItem("estudo:anexo-" + id)) {
      alert("Sem espaço para o anexo neste aparelho.");
      return false;
    }
    alterar?.([...lista, { id, nome }]);
    return true;
  }
  function salvar(f: File) {
    if (f.size > 600000) return alert("Escolha um arquivo de até 600 KB.");
    const leitor = new FileReader();
    leitor.onload = () => anexar(f.name, String(leitor.result));
    leitor.onerror = () => alert("Não foi possível ler este arquivo.");
    leitor.readAsDataURL(f);
  }
  return (
    <div>
      {lista.map((a) => (
        <div key={a.id}>
          <Anexo a={a} />
          {alterar && (
            <button
              onClick={() => {
                if (confirm("Remover o arquivo?")) {
                  alterar(lista.filter((x) => x.id !== a.id));
                  arquivo(a.id).mudar(() => ({ url: "" }));
                }
              }}
            >
              Remover
            </button>
          )}
        </div>
      ))}
      {alterar && (
        <>
          <div className="fita">
            <label className="botao">
              Anexar até 600 KB
              <input
                className="so-leitor"
                type="file"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void salvar(f);
                  e.target.value = "";
                }}
              />
            </label>
            <button onClick={() => setDesenhar(!desenhar)}>{desenhar ? "Fechar desenho" : "Desenhar"}</button>
          </div>
          {desenhar && (
            <>
              <canvas
                width={900}
                height={400}
                ref={canvas}
                onPointerDown={(e) => {
                  const c = e.currentTarget;
                  c.setPointerCapture(e.pointerId);
                  const p = c.getContext("2d")!;
                  p.beginPath();
                  p.lineWidth = 4;
                  p.strokeStyle = "#14233b";
                  p.moveTo(
                    (e.nativeEvent.offsetX * c.width) / c.clientWidth,
                    (e.nativeEvent.offsetY * c.height) / c.clientHeight,
                  );
                }}
                onPointerMove={(e) => {
                  const c = e.currentTarget;
                  if (c.hasPointerCapture(e.pointerId)) {
                    const p = c.getContext("2d")!;
                    p.lineTo(
                      (e.nativeEvent.offsetX * c.width) / c.clientWidth,
                      (e.nativeEvent.offsetY * c.height) / c.clientHeight,
                    );
                    p.stroke();
                  }
                }}
              />
              <button onClick={() => canvas.current!.getContext("2d")!.clearRect(0, 0, 900, 400)}>
                Limpar desenho
              </button>
              <button
                onClick={() => {
                  if (anexar("Desenho.png", canvas.current!.toDataURL("image/png"))) setDesenhar(false);
                }}
              >
                Salvar desenho
              </button>
            </>
          )}
        </>
      )}
    </div>
  );
}
export function Editor({
  id,
  texto,
  disciplina,
  trecho,
  revisando,
}: {
  revisando?: boolean;
  id: string;
  texto: string;
  disciplina: string;
  trecho?: string;
}) {
  const campo = useRef<HTMLTextAreaElement>(null),
    antes = useRef(texto);
  const [verso, setVerso] = useState<string | null>(null),
    [frente, setFrente] = useState(""),
    [aviso, mensagem] = useState("");
  const [foco, setFoco] = useState(false),
    [ver, setVer] = useState(!!revisando);
  const falha = useFalhaAoSalvar(),
    conta = useConta(),
    versoes = historico.usar()[id] ?? [];
  function salvar(t: string) {
    escrever(id, t);
    mensagem("");
  }
  function guardar() {
    if (antes.current !== texto) {
      registrar(id, antes.current);
      antes.current = texto;
    }
  }
  function inserir(a: string, b: string) {
    const c = campo.current!;
    c.focus();
    const ini = c.selectionStart,
      s = c.value.slice(ini, c.selectionEnd) || (a === "$" ? "x^2" : "texto");
    if (!document.execCommand("insertText", false, a + s + b)) {
      c.setRangeText(a + s + b);
      salvar(c.value);
    }
    c.setSelectionRange(ini + a.length, ini + a.length + s.length);
  }
  return (
    <div className={foco ? "nota-foco" : ""}>
      <div className="fita">
        <small role="status">
          {falha
            ? "Falha ao salvar"
            : conta.estado === "erro"
              ? "Sem sincronização"
              : conta.estado === "enviando"
                ? "Sincronizando…"
                : conta.em
                  ? "Última sincronização às " + new Date(conta.em).toLocaleTimeString("pt-BR")
                  : "Salvo neste aparelho"}
        </small>
        <button onClick={() => setFoco(!foco)}>{foco ? "Sair da tela cheia" : "Tela cheia"}</button>
        <button onClick={() => setVer(!ver)}>{ver ? "Editar" : "Prévia"}</button>
      </div>
      {ver ? (
        <Leitura texto={texto} alterar={salvar} />
      ) : (
        <>
          <div className="fita ferramentas-nota">
            <select
              aria-label="Inserir modelo"
              value=""
              onChange={(e) => {
                const nome = e.target.value;
                salvar(texto + (texto ? "\n\n" : "") + modelos[nome].map((x) => "## " + x + "\n").join("\n"));
                if (["Fórmula", "Pegadinha"].includes(nome)) atualizar(id, { colecao: nome });
              }}
            >
              <option value="">Inserir modelo</option>
              {Object.keys(modelos).map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
            {botoes.map(([nome, a, b]) => (
              <button key={nome} onMouseDown={(e) => e.preventDefault()} onClick={() => inserir(a, b)}>
                {nome}
              </button>
            ))}
            {["Desfazer", "Refazer"].map((t, i) => (
              <button
                key={t}
                onClick={() => {
                  campo.current!.focus();
                  document.execCommand(i ? "redo" : "undo");
                }}
              >
                {t}
              </button>
            ))}
          </div>
          <textarea
            ref={campo}
            className="papel"
            aria-label="Texto da nota"
            placeholder="Escreva aqui. Selecione um trecho para formatar ou criar um cartão."
            value={texto}
            onChange={(e) => salvar(e.target.value)}
            onBlur={guardar}
          />
        </>
      )}
      <div className="fita">
        <button
          onClick={() => {
            const c = campo.current;
            setVerso(c?.value.slice(c.selectionStart, c.selectionEnd) || trecho || texto);
          }}
        >
          Criar cartão
        </button>
        {versoes.length > 0 && (
          <select
            aria-label="Restaurar versão"
            value=""
            onChange={(e) => {
              const v = versoes[+e.target.value];
              if (confirm("Restaurar este texto?\n" + v.texto.slice(0, 200))) {
                registrar(id, texto);
                salvar(v.texto);
                antes.current = v.texto;
              }
            }}
          >
            <option value="">Histórico</option>
            {versoes.map((v, i) => (
              <option key={i} value={i}>
                {new Date(v.em).toLocaleString("pt-BR")} • {v.texto.slice(0, 20)}
              </option>
            ))}
          </select>
        )}
        {aviso}
      </div>
      {verso !== null && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            proprios.mudar((p) => ({
              lista: [
                ...p.lista,
                {
                  id: novoId(),
                  tipo: "conceito",
                  baralho: disciplina || "Meu Caderno",
                  frente: frente.trim(),
                  verso: verso.trim(),
                },
              ],
            }));
            setVerso(null);
            setFrente("");
            mensagem("Cartão criado");
          }}
        >
          <label className="campo">
            Frente
            <input value={frente} onChange={(e) => setFrente(e.target.value)} />
          </label>
          <label className="campo">
            Verso
            <textarea value={verso} onChange={(e) => setVerso(e.target.value)} />
          </label>
          <button disabled={!frente.trim() || !verso.trim()}>Salvar cartão</button>
          <button type="button" onClick={() => setVerso(null)}>
            Cancelar
          </button>
        </form>
      )}
    </div>
  );
}
