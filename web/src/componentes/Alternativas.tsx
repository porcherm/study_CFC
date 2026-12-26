import { useRef } from "react";
import type { Questao } from "../dados/conteudo.ts";
import { LETRAS, type Letra } from "../nucleo/tipos.ts";
import { Icone } from "./basicos.tsx";
import { Marcado } from "./QuestaoTexto.tsx";

interface Props {
  q: Questao; ordem: Letra[]; escolhida: Letra | null; corrigida: boolean;
  riscadas?: Letra[]; aoEscolher?: (l: Letra) => void; aoRiscar?: (l: Letra) => void;
}

/** A tela mostra A a D pela posição; por dentro vale a letra original da banca. */
export function Alternativas({ q, ordem, escolhida, corrigida, riscadas = [], aoEscolher, aoRiscar }: Props) {
  // Só festeja ou acusa na hora da correção, não a cada vez que a questão é revista.
  const jaCorrigida = useRef(corrigida);
  if (corrigida)
    return (
      <ul className={`alternativas ${jaCorrigida.current ? "" : "viva"}`} aria-label="Alternativas corrigidas">
        {ordem.map((l, i) => {
          const certa = l === q.gabarito, minha = l === escolhida;
          const errada = minha && !certa && !q.anulada;
          return (
            <li key={l} className={`alt ${certa ? "certa" : errada ? "errada" : ""}`}>
              <div className="corpo">
                <span className="letra">{LETRAS[i]}</span>
                <div className="texto"><Marcado md={q.alternativas[l]} q={q} /></div>
                {certa ? <span className="veredito verde"><Icone nome="certo" />{minha ? "Você acertou" : "Correta"}</span>
                  : errada ? <span className="veredito vermelho"><Icone nome="erro" />Sua resposta</span>
                    : minha ? <span className="veredito">Sua resposta</span> : null}
              </div>
            </li>
          );
        })}
      </ul>
    );
  return (
    <fieldset className="alternativas">
      <legend className="so-leitor">Alternativas</legend>
      {ordem.map((l, i) => {
        const riscada = riscadas.includes(l);
        return (
          <div key={l} className={`alt ${riscada ? "riscada" : ""}`}>
            <label className="corpo">
              <input type="radio" name={q.id} checked={escolhida === l} onChange={() => aoEscolher?.(l)} />
              <span className="letra">{LETRAS[i]}</span>
              <div className="texto"><Marcado md={q.alternativas[l]} q={q} /></div>
            </label>
            {aoRiscar && (
              <button type="button" className="riscar" aria-pressed={riscada} aria-label={`Riscar alternativa ${LETRAS[i]}`} onClick={() => aoRiscar(l)}>
                <Icone nome="riscar" />
              </button>
            )}
          </div>
        );
      })}
    </fieldset>
  );
}
