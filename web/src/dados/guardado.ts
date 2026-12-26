/** Dados guardados neste aparelho, com aviso quando o navegador não deixa gravar. */
import { useSyncExternalStore } from "react";

let falhou = false;
const daFalha = new Set<() => void>();
const marcar = (v: boolean) => { if (v !== falhou) { falhou = v; daFalha.forEach((f) => f()); } };
export const useFalhaAoSalvar = () => useSyncExternalStore((f) => { daFalha.add(f); return () => void daFalha.delete(f); }, () => falhou);

export function gravar(chave: string, valor: unknown) {
  try { localStorage.setItem(chave, JSON.stringify(valor)); marcar(false); window.dispatchEvent(new Event("gravou")); } catch { marcar(true); }
}
export function lerGuardado<T>(chave: string): T | null {
  try { return JSON.parse(localStorage.getItem(chave) ?? "null"); } catch { return null; }
}

/** Um valor só, compartilhado entre telas e abas. */
export function guardado<T extends object>(nome: string, inicial: T) {
  const chave = `estudo:${nome}`, ouvintes = new Set<() => void>();
  let valor: T | null = null;
  const ler = () => (valor ??= lerGuardado<T>(chave) ?? inicial);
  const avisar = () => ouvintes.forEach((f) => f());
  if (typeof window !== "undefined")
    window.addEventListener("storage", (e) => { if (!e.key || e.key === chave) { valor = null; avisar(); } });
  const assinar = (f: () => void) => { ouvintes.add(f); return () => void ouvintes.delete(f); };
  return {
    ler,
    mudar(f: (v: T) => T) { valor = f(ler()); gravar(chave, valor); avisar(); },
    usar: () => useSyncExternalStore(assinar, ler),
  };
}

const NOSSAS = /^(sessao:|estudo:)|^tema$/;
const chaves = () => Object.keys(localStorage).filter((k) => NOSSAS.test(k));
export const copiaDeSeguranca = () =>
  JSON.stringify({ formato: "estudo-cfc", versao: 1, criada_em: new Date().toISOString(), dados: Object.fromEntries(chaves().map((k) => [k, localStorage.getItem(k)])) });
/** Troca tudo pelo que está no arquivo. Se algo falhar, volta ao que era. */
export function restaurar(texto: string) {
  const c = JSON.parse(texto);
  const pares = c?.formato === "estudo-cfc" && c.versao === 1 && c.dados && typeof c.dados === "object" ? Object.entries(c.dados) : null;
  if (!pares) throw new Error("formato");
  for (const [k, v] of pares) { if (!NOSSAS.test(k) || typeof v !== "string") throw new Error("formato"); if (k !== "tema") JSON.parse(v); }
  const antes = chaves().map((k) => [k, localStorage.getItem(k)!] as const);
  try { apagarTudo(); for (const [k, v] of pares) localStorage.setItem(k, v as string); }
  catch (e) { apagarTudo(); for (const [k, v] of antes) localStorage.setItem(k, v); throw e; }
}
export const apagarTudo = () => chaves().forEach((k) => localStorage.removeItem(k));
