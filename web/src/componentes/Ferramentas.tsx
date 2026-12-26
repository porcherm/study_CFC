import { useState } from "react";

const formatar = (n: number) => (Number.isFinite(n) ? n.toLocaleString("pt-BR", { maximumFractionDigits: 8 }) : "Erro");
type Op = "+" | "−" | "×" | "÷";
/** Arredonda a 12 algarismos para 0,1 + 0,2 dar 0,3. */
const conta = (a: number, op: Op, b: number) =>
  Number((op === "+" ? a + b : op === "−" ? a - b : op === "×" ? a * b : b === 0 ? NaN : a / b).toPrecision(12));

function Calculadora() {
  const [digitos, setDigitos] = useState("0");
  const [acumulado, setAcumulado] = useState<number | null>(null);
  const [op, setOp] = useState<Op | null>(null);
  const [novo, setNovo] = useState(true);
  const valor = Number(digitos.replace(",", "."));

  const mostrar = (n: number) => { setDigitos(String(n).replace(".", ",")); setNovo(true); };
  const digitar = (d: string) => {
    const base = novo ? "0" : digitos;
    if (d === "," && base.includes(",")) return;
    if (base.replace(/\D/g, "").length >= 14) return;
    setDigitos(d === "," ? base + "," : base === "0" ? d : base + d);
    setNovo(false);
  };
  const operar = (proxima: Op | null) => {
    const r = acumulado !== null && op && !novo ? conta(acumulado, op, valor) : proxima && acumulado !== null && op ? acumulado : acumulado !== null && op ? conta(acumulado, op, valor) : valor;
    mostrar(r); setAcumulado(proxima ? r : null); setOp(proxima);
  };
  const limpar = () => { setDigitos("0"); setAcumulado(null); setOp(null); setNovo(true); };
  const porcento = () => mostrar(acumulado !== null && (op === "+" || op === "−") ? conta(acumulado * valor, "÷", 100) : conta(valor, "÷", 100));
  const teclas: [string, () => void, string?][] = [
    ["C", limpar, "Limpar"], ["±", () => mostrar(-valor), "Trocar sinal"], ["%", porcento, "Por cento"], ["÷", () => operar("÷"), "Dividir"],
    ...["7", "8", "9"].map((d) => [d, () => digitar(d)] as [string, () => void]), ["×", () => operar("×"), "Multiplicar"],
    ...["4", "5", "6"].map((d) => [d, () => digitar(d)] as [string, () => void]), ["−", () => operar("−"), "Subtrair"],
    ...["1", "2", "3"].map((d) => [d, () => digitar(d)] as [string, () => void]), ["+", () => operar("+"), "Somar"],
    ["0", () => digitar("0")], [",", () => digitar(","), "Vírgula"], ["=", () => operar(null), "Igual"],
  ];
  return (
    <div className="calculadora">
      <output aria-live="polite">{novo ? (digitos === "NaN" ? "Erro" : formatar(valor)) : digitos}</output>
      <div>{teclas.map(([t, f, nome]) => <button key={t} type="button" className={/[÷×−+=]/.test(t) ? "op" : ""} aria-label={nome} aria-pressed={op === t || undefined} onClick={f}>{t}</button>)}</div>
    </div>
  );
}

export function Ferramentas({ rascunho, aoEscrever }: { rascunho: string; aoEscrever: (t: string) => void }) {
  return (
    <>
      <Calculadora />
      <label className="campo">Rascunho
        <textarea rows={5} value={rascunho} onChange={(e) => aoEscrever(e.target.value)} />
      </label>
    </>
  );
}
