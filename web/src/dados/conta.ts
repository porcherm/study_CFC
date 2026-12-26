/** Situação da conta. A parte pesada (Firebase) só é baixada por quem entra. */
import { useSyncExternalStore } from "react";

export const TEM_NUVEM = !!import.meta.env.VITE_FIREBASE_CONFIG;
export const ESTADO = "nuvem:estado";
export interface Situacao { email: string | null; comSenha?: boolean; estado: "fora" | "abrindo" | "enviando" | "em_dia" | "erro"; em?: number; motivo?: string }

let atual: Situacao = { email: null, estado: "fora" };
const ouvintes = new Set<() => void>();
export const definir = (s: Partial<Situacao>) => { atual = { ...atual, ...s }; ouvintes.forEach((f) => f()); };
export const useConta = () => useSyncExternalStore((f) => { ouvintes.add(f); return () => void ouvintes.delete(f); }, () => atual);

export const nuvem = () => import("./nuvem.ts");
/** Quem já entrou neste aparelho volta a sincronizar sozinho, depois que a tela abre. */
export function retomarConta() {
  let entrou = false;
  try { entrou = !!localStorage.getItem(ESTADO); } catch { /* sem armazenamento não há conta */ }
  if (!TEM_NUVEM || !entrou) return;
  definir({ estado: "abrindo" });
  setTimeout(() => void nuvem().catch(() => definir({ estado: "erro", motivo: "Não foi possível abrir sua conta agora." })), 1500);
}
