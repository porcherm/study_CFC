/** Peças que dão movimento e cor às telas. O movimento em si fica em vida.css e some com "menos movimento" no sistema. */
import { useLayoutEffect, useRef } from "react";
import { chaveDia, comoData, somarDias } from "../nucleo/dias.ts";
import { Icone } from "./basicos.tsx";

const escrever = (n: number) => n.toLocaleString("pt-BR");
/** Número que sobe até o valor. O valor certo já está na tela para quem usa leitor ou desligou o movimento. */
export function Contar({ n }: { n: number }) {
  const ref = useRef<HTMLSpanElement>(null), antes = useRef(0);
  useLayoutEffect(() => {
    const de = antes.current, no = ref.current!.firstChild!;
    if (de === n || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t0 = performance.now();
    let quadro = 0;
    const passo = (t: number) => {
      const p = Math.min(1, Math.max(0, t - t0) / 800);
      no.nodeValue = escrever(Math.round(de + (n - de) * (1 - (1 - p) ** 3)));
      if (p < 1) quadro = requestAnimationFrame(passo); else antes.current = n;
    };
    passo(t0);
    return () => { cancelAnimationFrame(quadro); no.nodeValue = escrever(n); };
  }, [n]);
  return <span ref={ref}>{escrever(n)}</span>;
}

/** Anel de progresso, de 0 a 1. O número vai escrito ao lado ou dentro. */
export function Anel({ parte }: { parte: number }) {
  return (
    <svg className="anel" viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="28" /><circle className="cheio" cx="32" cy="32" r="28" pathLength={1} style={{ strokeDashoffset: 1 - Math.min(1, parte) }} />
    </svg>
  );
}

const NOMES = ["segunda", "terça", "quarta", "quinta", "sexta", "sábado", "domingo"];
/** Os sete dias desta semana, marcados quando houve estudo. */
export function Semana({ total }: { total: (dia: string) => number }) {
  const hoje = chaveDia(Date.now()), segunda = somarDias(hoje, -((comoData(hoje).getDay() + 6) % 7));
  return (
    <ol className="semana-dias" aria-label="Estudo nesta semana">
      {NOMES.map((nome, i) => {
        const dia = somarDias(segunda, i), fez = total(dia) > 0;
        return (
          <li key={nome} className={`${fez ? "fez" : ""} ${dia === hoje ? "hoje" : ""}`}>
            <span aria-hidden="true">{nome[0].toUpperCase()}</span><i aria-hidden="true">{fez && <Icone nome="certo" />}</i>
            <span className="so-leitor">{nome}: {fez ? "estudou" : dia > hoje ? "ainda não chegou" : "sem estudo"}</span>
          </li>
        );
      })}
    </ol>
  );
}

const FICHAS: Record<string, [cor: string, traco: string]> = {
  "contabilidade-geral": ["azul", "M4 6h16M12 6v14M6 10h3M6 14h3M15 10h3"],
  custos: ["amarelo", "M4 20V10l5 3v-3l5 3v-3l6 4v6zM8.500 16.500h1M13.500 16.500h1"],
  "setor-publico": ["petroleo", "M3 9l9-5 9 5zM5 9v8M10 9v8M14 9v8M19 9v8M3 20h18"],
  gerencial: ["amarelo", "M11 4v9h9a9 9 0 1 1-9-9zM15 3.500A8 8 0 0 1 20.500 9H15z"],
  controladoria: ["amarelo", "M5 4v5M5 13v7M12 4v1M12 9v11M19 4v9M19 17v3M3 11h4M10 7h4M17 15h4"],
  direito: ["tinta", "M12 4v16M8 20h8M5 7h14M5 7l-2.500 6h5zM19 7l-2.500 6h5z"],
  "matematica-estatistica": ["tinta", "M5 19L19 5M7.500 5a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5zM16.500 14a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z"],
  teoria: ["azul", "M9 18h6M10 21h4M12 3a6 6 0 0 0-3.500 10.900c.5.400.5 1.100.5 2.100h6c0-1 0-1.700.5-2.100A6 6 0 0 0 12 3z"],
  etica: ["petroleo", "M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6zM9 12l2 2 4-4"],
  "principios-nbc": ["azul", "M6 3h12v18H6zM9.500 8h5M9.500 12h5"],
  auditoria: ["petroleo", "M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15.500 15.500L20 20M8 10.500l2 2 3-3.500"],
  pericia: ["petroleo", "M18 12V6l-3-3H6v18h5M9 9h6M9 13h3M16.500 15a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"],
  portugues: ["tinta", "M3 19L8 5l5 14M4.800 14h6.400M21 13v6M21 16a2.700 2.700 0 1 0-5.400 0 2.700 2.700 0 0 0 5.400 0z"],
};
/** Bloco de cor da disciplina. A cor agrupa: contabilidade, custos e gestão, controle público e profissional, e apoio. */
export function Ficha({ disciplina }: { disciplina: string }) {
  const [cor, traco] = FICHAS[disciplina] ?? ["tinta", "M6 3h12v18H6zM9 8h6"];
  return <span className={`ficha ${cor}`} aria-hidden="true"><svg viewBox="0 0 24 24"><path d={traco} /></svg></span>;
}
