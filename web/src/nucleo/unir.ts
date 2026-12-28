/**
 * Junta o que mudou neste aparelho com o que mudou em outro. "base" é o último estado igual nos dois:
 * o que só um lado mudou vale, inclusive o que ele apagou. Se os dois mudaram a mesma coisa, vale a regra de cada dado.
 */
type Valor = unknown;
type Mapa = Record<string, Valor>;
const igual = (a: Valor, b: Valor) => JSON.stringify(a) === JSON.stringify(b);
const mapa = (v: Valor): v is Mapa => !!v && typeof v === "object" && !Array.isArray(v);
type Conflito = (b: Valor, l: Valor, r: Valor) => Valor;

function tres(b: Valor, l: Valor, r: Valor, conflito: Conflito): Valor {
  if (igual(l, r) || igual(r, b)) return l;
  if (igual(l, b)) return r;
  return l === undefined ? r : r === undefined ? l : conflito(b, l, r);
}
function porChave(b: Valor, l: Mapa, r: Mapa, conflito: Conflito): Mapa {
  const antes = mapa(b) ? b : {};
  return Object.fromEntries([...new Set([...Object.keys(l), ...Object.keys(r)])].map((k) => [k, tres(antes[k], l[k], r[k], conflito)]).filter(([, v]) => v !== undefined));
}
/** Cartão tem identidade própria; resposta avulsa e grifo são o que são. */
const nome = (x: Valor) => (mapa(x) && x.id && !x.em ? String(x.id) : JSON.stringify(x));
const geral: Conflito = (b, l, r) => {
  if (mapa(l) && mapa(r)) return porChave(b, l, r, geral);
  if (Array.isArray(l) && Array.isArray(r)) {
    const m = (v: Valor) => Object.fromEntries((Array.isArray(v) ? v : []).map((x) => [`:${nome(x)}`, x]));
    return Object.values(porChave(m(b), m(l), m(r), geral));
  }
  return l;
};
const REGRAS: Record<string, Conflito> = {
  // Contagem por dia: soma o que cada aparelho fez.
  "estudo:diario": (b, l, r) => porChave(b, l as Mapa, r as Mapa, (x, y, z) => Number(y) + Number(z) - Number(x ?? 0)),
  // O estado de um cartão é um conjunto só: vale a revisão mais recente, sem misturar campos.
  "estudo:revisoes": (b, l, r) => porChave(b, l as Mapa, r as Mapa, (_, y, z) => (((y as Mapa).ultima as number) ?? 0) >= (((z as Mapa).ultima as number) ?? 0) ? y : z),
  // Misturar dois planos daria um terceiro que ninguém montou.
  // No primeiro encontro com a conta, vale o de prova mais adiante e, no empate, o da conta, que já tem o tempo estudado.
  "estudo:plano": (b, l, r) => {
    const prova = (v: Valor) => ((v as { atual: { prova: string } | null }).atual?.prova ?? "");
    return b === undefined && prova(r) >= prova(l) ? r : l;
  },
};
const respondidas = (s: Mapa) => Object.keys((s.respostas as Mapa) ?? {}).length;
/** A prova encerrada vence a aberta; entre duas abertas, a que tem mais respostas. */
const sessao = (l: Mapa, r: Mapa) => (!!l.finalizadaEm !== !!r.finalizadaEm ? (l.finalizadaEm ? l : r) : respondidas(l) >= respondidas(r) ? l : r);

/** O que guardar para saber depois se mudou. De cada prova basta um resumo: guardar tudo dobraria o espaço usado. */
export function marca(chave: string, valor: string | null): string | null {
  if (valor === null || !chave.startsWith("sessao:")) return valor;
  let a = 5381, b = 52711;
  for (let i = 0; i < valor.length; i++) { const c = valor.charCodeAt(i); a = Math.imul(a, 33) ^ c; b = Math.imul(b, 31) + c | 0; }
  return `${valor.length}.${a >>> 0}.${b >>> 0}`;
}
/** Recebe e devolve o texto salvo; null é apagado. */
export function unir(chave: string, base: string | null, local: string | null, remoto: string | null): string | null {
  if (local === remoto || marca(chave, remoto) === base) return local;
  if (marca(chave, local) === base) return remoto;
  if (local === null || remoto === null) return local ?? remoto;
  const l = JSON.parse(local), r = JSON.parse(remoto);
  return JSON.stringify(chave.startsWith("sessao:") ? sessao(l, r) : (REGRAS[chave] ?? geral)(base === null ? undefined : JSON.parse(base), l, r));
}
