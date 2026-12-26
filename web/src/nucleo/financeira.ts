/** Calculadora financeira em ponto fixo de 30 casas, sem ponto flutuante. Pagamentos no fim de cada período. */
const CASAS = 30, UM = 10n ** BigInt(CASAS);
const vezes = (a: bigint, b: bigint) => (a * b) / UM;
const divide = (a: bigint, b: bigint) => (a * UM) / b;

/** Aceita "1.234,56" e "1234,56". */
export function ler(texto: string): bigint | null {
  const t = texto.trim().replace(/\s/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".");
  const m = /^([-−]?)(\d{1,15})(?:\.(\d{0,20}))?$/.exec(t);
  return m && (m[1] ? -1n : 1n) * (BigInt(m[2]) * UM + BigInt((m[3] ?? "").padEnd(CASAS, "0")));
}
export function mostrar(v: bigint, casas = 2): string {
  const passo = 10n ** BigInt(CASAS - casas), abs = v < 0n ? -v : v, r = (abs + passo / 2n) / passo, base = 10n ** BigInt(casas);
  const inteiro = String(r / base).replace(/\B(?=(\d{3})+$)/g, ".");
  return `${v < 0n && r ? "−" : ""}${inteiro}${casas ? "," + String(r % base).padStart(casas, "0") : ""}`;
}
function potencia(b: bigint, n: number): bigint {
  let r = UM;
  for (; n > 0; n = Math.floor(n / 2), b = vezes(b, b)) if (n % 2) r = vezes(r, b);
  return r;
}

export type Campo = "n" | "i" | "pv" | "pmt" | "fv";
/** `n` em períodos inteiros; `i` em % por período. Dinheiro que entra é positivo e o que sai é negativo. */
export type Valores = { n: number; i: bigint; pv: bigint; pmt: bigint; fv: bigint };

/** Soma dos fluxos no fim do prazo: zero quando os cinco valores fecham. */
function saldo(v: Valores): bigint {
  const i = v.i / 100n, f = potencia(UM + i, v.n);
  return vezes(v.pv, f) + (i === 0n ? v.pmt * BigInt(v.n) : vezes(v.pmt, divide(f - UM, i))) + v.fv;
}

export function calcular(alvo: Campo, v: Valores): bigint | number | null {
  if (alvo !== "n" && (!Number.isInteger(v.n) || v.n < 1 || v.n > 1200)) return null;
  if (alvo !== "i" && v.i <= -100n * UM) return null;
  const i = v.i / 100n;
  if (alvo === "fv") return -saldo({ ...v, fv: 0n });
  if (alvo === "pv") return -divide(saldo({ ...v, pv: 0n }), potencia(UM + i, v.n));
  if (alvo === "pmt") {
    const f = potencia(UM + i, v.n);
    return -divide(saldo({ ...v, pmt: 0n }), i === 0n ? BigInt(v.n) * UM : divide(f - UM, i));
  }
  if (alvo === "n") {
    // Primeiro período inteiro em que os fluxos fecham ou trocam de sinal, como na HP 12C.
    const inicio = v.pv + v.fv;
    if (inicio === 0n) return null;
    for (let n = 1; n <= 1200; n++) { const s = saldo({ ...v, n }); if (s === 0n || s > 0n !== inicio > 0n) return n; }
    return null;
  }
  // Taxa por bisseção, entre 0% e 1.000% por período.
  const g = (x: bigint) => saldo({ ...v, i: x });
  let a = 0n, b = 1000n * UM;
  const ga = g(a), gb = g(b);
  if (ga === 0n) return 0n;
  if (ga > 0n === gb > 0n) return null;
  for (let k = 0; k < 90; k++) { const m = (a + b) / 2n; if (g(m) > 0n === ga > 0n) a = m; else b = m; }
  return (a + b) / 2n;
}
