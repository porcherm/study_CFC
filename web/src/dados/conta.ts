/** Situação da conta. A parte pesada (Firebase) só é baixada por quem entra. */
import { useSyncExternalStore } from "react";

export const TEM_NUVEM = !!import.meta.env.VITE_FIREBASE_CONFIG;
/** Mínimo do NIST SP 800-63B para senha sem segundo fator. O servidor cobra o mesmo: veja SEGURANCA.md. */
export const MINIMO_DA_SENHA = 15;
export const ESTADO = "nuvem:estado";
export interface Situacao { email: string | null; comSenha?: boolean; confirmado?: boolean; estado: "fora" | "abrindo" | "enviando" | "em_dia" | "erro"; em?: number; motivo?: string }

let atual: Situacao = { email: null, estado: "fora" };
const ouvintes = new Set<() => void>();
export const definir = (s: Partial<Situacao>) => { atual = { ...atual, ...s }; ouvintes.forEach((f) => f()); };
export const useConta = () => useSyncExternalStore((f) => { ouvintes.add(f); return () => void ouvintes.delete(f); }, () => atual);

/** Pode estudar: tem conta aberta, está abrindo a sua, ou o site foi montado sem contas. */
export const useLiberado = () => { const { email, estado } = useConta(); return !TEM_NUVEM || !!email || estado !== "fora"; };
/** Este aparelho já guarda os dados de uma conta. */
export const jaEntrou = () => { try { return !!localStorage.getItem(ESTADO); } catch { return false; } };

export const nuvem = () => import("./nuvem.ts");
/** Quem já entrou neste aparelho volta a sincronizar sozinho, depois que a tela abre. */
export function retomarConta() {
  if (!TEM_NUVEM || !jaEntrou()) return;
  definir({ estado: "abrindo" });
  setTimeout(() => void nuvem().catch(() => definir({ estado: "erro", motivo: "Não foi possível abrir sua conta agora." })), 1500);
}
