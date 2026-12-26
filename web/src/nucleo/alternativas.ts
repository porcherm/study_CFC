import { comSemente, embaralhar } from "./semente.ts";
import { LETRAS, type Letra } from "./tipos.ts";

// A letra citada é sempre maiúscula: "alternativas a seguir" não cita a letra A.
const CITA_LETRA = /\b(?:[Aa]lternativas?|[Ll]etras?|[Oo]p[çc](?:ão|ões)|[Ii]tens|[Ii]tem)\s+["“(]?[A-D](?![\p{L}\d])/u;
const CITA_GRUPO =
  /\b(?:todas|nenhuma)\s+(?:as|das)\s+(?:alternativas|op[çc]ões|respostas|anteriores)|\b(?:alternativas|op[çc]ões|respostas|afirmativas)\s+anteriores|\bdemais\s+(?:alternativas|op[çc]ões)/iu;

/** Primeiro número do texto, no formato brasileiro. Entre parênteses é negativo. */
export function numero(texto: string): number | null {
  const limpo = texto.replace(/[*_\\]|<[^>]+>/g, "");
  const m = limpo.match(/(\()?\s*(?:R\$|US\$|\$)?\s*(-?)\s*(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?/);
  if (!m) return null;
  const valor = Number(m[3].replaceAll(".", "") + "." + (m[4] ?? "0"));
  return m[1] || m[2] ? -valor : valor;
}

export function podeEmbaralhar(alternativas: Record<Letra, string>, enunciado = ""): boolean {
  const textos = LETRAS.map((l) => alternativas[l]);
  if ([...textos, enunciado].some((t) => CITA_LETRA.test(t)) || textos.some((t) => CITA_GRUPO.test(t))) return false;
  const valores = textos.map(numero);
  const crescente = valores.every((v, i) => v !== null && (i === 0 || v > valores[i - 1]!));
  return !crescente;
}

/** Ordem de exibição: a posição 0 mostra a letra original `ordem[0]`. As respostas são salvas pela letra original. */
export function ordemDasAlternativas(semente: string, questaoId: string, alternativas: Record<Letra, string>, enunciado = ""): Letra[] {
  return podeEmbaralhar(alternativas, enunciado) ? embaralhar(LETRAS, comSemente(`${semente}|${questaoId}`)) : [...LETRAS];
}
