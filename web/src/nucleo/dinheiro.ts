/** Dinheiro em centavos inteiros. Nada passa por ponto flutuante. */
import { ler } from "./financeira.ts";

/** Lê "1.234,56". Recusa mais de duas casas. */
export function centavos(texto: string): number | null {
  const v = ler(texto), casa = 10n ** 28n;
  return v === null || v % casa ? null : Number(v / casa);
}
export function reais(c: number): string {
  const s = String(Math.abs(c)).padStart(3, "0");
  return `${c < 0 ? "−" : ""}${s.slice(0, -2).replace(/\B(?=(\d{3})+$)/g, ".")},${s.slice(-2)}`;
}
/** a × b ÷ c, arredondado para o inteiro mais próximo (metade para cima). Valores não negativos. */
export const proporcao = (a: number, b: number, c: number): number => Number((2n * BigInt(a) * BigInt(b) + BigInt(c)) / (2n * BigInt(c)));
