import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, type ReactNode } from "react";
import { Contar } from "./vida.tsx";

const TRACOS = {
  inicio: "M4 11l8-7 8 7v9h-5v-6H9v6H4z", provas: "M6 3h9l4 4v14H6zM9 11h7M9 15h7", simulados: "M4 4h6v6H4zM4 14h6v6H4zM14 6h6M14 9h4M14 16h6M14 19h4",
  estudar: "M4 5h6a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h6z", cartoes: "M7 3h13v13H7zM4 8v12h12", desempenho: "M4 20h16M6 16l4-5 4 3 5-8",
  favorito: "M12 4l2.500 5 5.500.8-4 3.900 1 5.500-5-2.600-5 2.600 1-5.500-4-3.900 5.500-.8z",
  voltar: "M15 5l-7 7 7 7", seta: "M9 5l7 7-7 7", mapa: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z", marcar: "M6 3h12v18l-6-5-6 5z",
  certo: "M4 12.5l5 5L20 6.5", erro: "M6 6l12 12M18 6L6 18", riscar: "M4 12h16M8 7.5c0-2 2-3 4-3s3.5.7 4 2M8 17c.7 1.500 2 2.500 4 2.500 2.500 0 4-1.500 4-3.500",
  pausa: "M9 5v14M15 5v14", ferramentas: "M5 3h14v18H5zM8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01",
  aviso: "M12 4l9 16H3zM12 10v4M12 17h.01", tema: "M12 3a9 9 0 1 0 9 9 7 7 0 0 1-9-9z",
  agenda: "M4 6h16v14H4zM4 10h16M8 3v5M16 3v5M8 14h3", edital: "M4 6l1.500 1.500L8 5M4 13l1.500 1.500L8 12M4 20h4M11 6.500h9M11 13.500h9M11 20h9", livro: "M5 3h15v18H5zM8 3v18M11 8h6M11 12h4", caderno: "M6 3h13v18H6zM3.500 8H8M3.500 12H8M3.500 16H8M11 9.500l4 4M15 9.500l-4 4",
  razonete: "M4 6h16M12 6v14M6 10h3M6 14h3M15 10h3", busca: "M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15.500 15.500L20 20", biblioteca: "M5 4h4v16H5zM9 4h4v16H9zM14.500 5l3.500-1 3 15-3.500 1z",
  desafio: "M6 21V4M6 4h12l-3 4 3 4H6",
  carteira: "M3 6h18v12H3zM6.500 15c0-3 5-3 5 0M9 8.500a1.700 1.700 0 1 0 0 3.400 1.700 1.700 0 0 0 0-3.400zM14 10h4M14 14h4", conta: "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4.500 20c1-4 4-5.500 7.500-5.500s6.500 1.500 7.500 5.500",
} as const;
export type NomeIcone = keyof typeof TRACOS;
export function Icone({ nome }: { nome: NomeIcone }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d={TRACOS[nome]} /></svg>;
}

export function Janela({ titulo, descricao, aberta, aoFechar, children }: {
  titulo: string; descricao?: string; aberta: boolean; aoFechar: () => void; children: ReactNode;
}) {
  return (
    <Dialog.Root open={aberta} onOpenChange={(a) => !a && aoFechar()}>
      <Dialog.Portal>
        <Dialog.Overlay className="veu" />
        <Dialog.Content className="janela" {...(descricao ? {} : { "aria-describedby": undefined })}>
          <div className="janela-topo">
            <Dialog.Title>{titulo}</Dialog.Title>
            <Dialog.Close className="botao so-icone" aria-label="Fechar"><Icone nome="erro" /></Dialog.Close>
          </div>
          {descricao && <Dialog.Description>{descricao}</Dialog.Description>}
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Conta em T: dois lados que se comparam. */
export function Razonete({ esquerda, direita, linhas }: { esquerda: string; direita: string; linhas: { nome: string; a: number; b: number }[] }) {
  const soma = (k: "a" | "b") => linhas.reduce((s, l) => s + l[k], 0);
  return (
    <table className="razonete">
      <caption className="so-leitor">{esquerda} e {direita.toLowerCase()} por disciplina</caption>
      <thead><tr><th scope="col"><Icone nome="certo" />{esquerda}</th><th scope="col"><Icone nome="erro" />{direita}</th></tr></thead>
      <tbody>
        {linhas.map((l) => (
          <tr key={l.nome}>
            <td><span>{l.nome}</span> <b>{l.a}</b></td>
            <td><b>{l.b}</b><span aria-hidden="true">{l.nome}</span></td>
          </tr>
        ))}
      </tbody>
      <tfoot><tr><td className="verde"><span className="so-leitor">Total </span><Contar n={soma("a")} /></td><td className="vermelho"><Contar n={soma("b")} /></td></tr></tfoot>
    </table>
  );
}

export function Opcoes<T extends string | number>({ titulo, nome, valor, aoMudar, opcoes }: {
  titulo: string; nome: string; valor: T; aoMudar: (v: T) => void; opcoes: readonly (readonly [T, string])[];
}) {
  return (
    <fieldset className="segmentos">
      <legend>{titulo}</legend>
      <div>{opcoes.map(([v, t]) => <label key={v}><input type="radio" name={nome} checked={valor === v} onChange={() => aoMudar(v)} />{t}</label>)}</div>
    </fieldset>
  );
}

export const Carregando = () => <p className="estado apoio" role="status">Carregando…</p>;

export function Falha({ tentar }: { tentar: () => void }) {
  return (
    <div className="estado" role="alert">
      <p>{navigator.onLine ? "Não foi possível carregar as questões." : "Sem internet. O que você já respondeu está salvo neste aparelho."}</p>
      <button className="botao contorno" onClick={tentar}>Tentar de novo</button>
    </div>
  );
}

export const useTitulo = (t: string) => useEffect(() => { document.title = `${t} · Estudo para o Exame de Suficiência`; }, [t]);
