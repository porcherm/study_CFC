import { useState } from "react";
import { calcular, ler, mostrar, type Campo, type Valores } from "../nucleo/financeira.ts";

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

const CAMPOS: [Campo, string][] = [["n", "Períodos (n)"], ["i", "Taxa por período, em % (i)"], ["pv", "Valor presente (PV)"], ["pmt", "Parcela no fim do período (PMT)"], ["fv", "Valor futuro (FV)"]];

function Financeira() {
  const [v, setV] = useState<Record<Campo, string>>({ n: "", i: "", pv: "", pmt: "", fv: "" });
  const [recado, setRecado] = useState("");
  const achar = (alvo: Campo) => {
    const lidos = CAMPOS.map(([c]) => [c, c === alvo || !v[c].trim() ? 0n : ler(v[c])] as const);
    if (lidos.some(([, x]) => x === null)) return setRecado("Há um campo com valor inválido. Use só números, como 1.234,56.");
    const { n, ...resto } = Object.fromEntries(lidos) as Record<Campo, bigint>;
    const r = calcular(alvo, { ...resto, n: Number(n / 10n ** 30n) } as Valores);
    if (r === null) return setRecado("Não há resultado com esses valores. Confira os sinais: o que entra é positivo e o que sai é negativo.");
    setV({ ...v, [alvo]: typeof r === "number" ? String(r) : mostrar(r, alvo === "i" ? 4 : 2) });
    setRecado("");
  };
  return (
    <div className="financeira">
      <p className="apoio">Preencha o que souber e toque em Calcular no que falta. Entrada é positiva; saída, negativa.</p>
      {CAMPOS.map(([c, nome]) => (
        <div key={c}>
          <label className="campo">{nome}<input inputMode="decimal" value={v[c]} onChange={(e) => setV({ ...v, [c]: e.target.value })} /></label>
          <button type="button" className="botao contorno" aria-label={`Calcular ${nome}`} onClick={() => achar(c)}>Calcular</button>
        </div>
      ))}
      <p role="status">{recado}</p>
      <button type="button" className="botao" onClick={() => { setV({ n: "", i: "", pv: "", pmt: "", fv: "" }); setRecado(""); }}>Limpar tudo</button>
    </div>
  );
}

import { criar } from "../dados/caderno.ts";
export function Ferramentas({ questao, rascunho, aoEscrever }: { questao:string; rascunho: string; aoEscrever: (t: string) => void }) {
  const [salvo, setSalvo] = useState("");
  const [qual, setQual] = useState("simples");
  return (
    <>
      <fieldset className="segmentos">
        <legend className="so-leitor">Calculadora</legend>
        <div>{[["simples", "Simples"], ["financeira", "Financeira"]].map(([k, t]) => <label key={k}><input type="radio" name="calculadora" checked={qual === k} onChange={() => setQual(k)} />{t}</label>)}</div>
      </fieldset>
      {qual === "simples" ? <Calculadora /> : <Financeira />}
      <label className="campo">Rascunho
        <textarea rows={5} value={rascunho} onChange={(e) => {setSalvo(""); aoEscrever(e.target.value)}} />
      </label>
      <div className="acoes-linha">{["Salvar rascunho no caderno","Transformar em anotação"].map((t,i)=><button key={t} className="botao" disabled={!rascunho.trim() || !!salvo} onClick={()=>{criar(rascunho,{rascunho:!i,origem:"q:"+questao}); setSalvo("Salvo no caderno")}}>{t}</button>)}
      <button className="botao" onClick={()=>{if(confirm("Limpar o rascunho da sessão?")) {aoEscrever(""); setSalvo("")}}}>Limpar rascunho</button></div><p role="status">{salvo}</p>
    </>
  );
}
