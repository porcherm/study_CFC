import { guardado } from "./guardado.ts";
import { chaveDia } from "../nucleo/dias.ts";

export type Arquivo = { id: string; nome: string };
export type Meta = {
  titulo?: string;
  disciplina?: string;
  tema?: string;
  etiquetas?: string;
  origem?: string;
  rascunho?: boolean;
  fixa?: boolean;
  lixo?: boolean;
  rever?: string;
  revista?: string;
  em?: number;
  arquivos?: Arquivo[];
  colecao?: string;
};
export const caderno = guardado<Record<string, Meta>>("caderno", {});
export function atualizar(id: string, dados: Meta) {
  caderno.mudar((m) => ({ ...m, [id]: { ...m[id], ...dados, em: Date.now() } }));
}
export const textos = guardado<Record<string, string>>("notas", {});
export function useNotasAtivas() {
  const todas = textos.usar(),
    dados = caderno.usar();
  return Object.fromEntries(Object.entries(todas).filter(([id]) => !dados[id]?.lixo));
}
export function escrever(id: string, texto: string) {
  textos.mudar(({ [id]: _, ...resto }) => (texto.trim() || id.startsWith("m-") ? { ...resto, [id]: texto } : resto));
  atualizar(id, {
    lixo: false,
    ...(!texto.trim() && !id.startsWith("m-") && !id.startsWith("g:") && !caderno.ler()[id]?.titulo
      ? { rever: "" }
      : {}),
  });
}
export function criar(texto: string, meta: Meta = {}) {
  const id = "m-" + crypto.randomUUID();
  escrever(id, texto);
  atualizar(id, meta);
  return id;
}
export const hoje = () => chaveDia(Date.now());
export const pendente = (n: Meta) => !n.lixo && !!n.rever && n.rever <= hoje();
export const normalizar = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
export const historico = guardado<Record<string, { em: number; texto: string }[]>>("versoes", {});
export function registrar(id: string, texto: string) {
  if (!texto.trim() || historico.ler()[id]?.[0]?.texto === texto) return;
  historico.mudar((h) => ({ ...h, [id]: [{ em: Date.now(), texto }, ...(h[id] ?? [])].slice(0, 5) }));
}
export const cores = ["Importante", "Memorizar", "Pegadinha", "Fórmula", "Dúvida"];
export const idGrifo = (q: string, g: { campo: string; ini: number; texto: string }) =>
  "g:" + JSON.stringify([q, g.campo, g.ini, g.texto]);
