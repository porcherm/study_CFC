import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router";
import { Alternativas } from "../componentes/Alternativas.tsx";
import { useTitulo } from "../componentes/basicos.tsx";
import { Rodape } from "../componentes/Moldura.tsx";
import { Marcado } from "../componentes/QuestaoTexto.tsx";
import { TEM_NUVEM } from "../dados/conta.ts";
import { consultaProva, edicaoDaQuestao, nomeEdicao, useIndice } from "../dados/conteudo.ts";
import { LETRAS, type Letra } from "../nucleo/tipos.ts";

/** Curta, com conta simples e dentro das normas atuais. */
const VITRINE = "2026.2-37";

export function Publica() {
  useTitulo("Comece por uma questão");
  const indice = useIndice();
  const q = useSuspenseQuery(consultaProva(edicaoDaQuestao(VITRINE))).data.find((x) => x.id === VITRINE)!;
  const edicao = indice.edicoes.find((e) => e.id === edicaoDaQuestao(VITRINE))!;
  const [escolhida, setEscolhida] = useState<Letra | null>(null);
  const [corrigida, setCorrigida] = useState(false);
  return (
    <main className="pagina publica">
      <header className="linha-topo marca-topo"><b className="titulo">Estudo para o Exame de Suficiência</b>{TEM_NUVEM && <Link to="/entrar">Entrar</Link>}</header>
      <h1>Responda uma questão do Exame de Suficiência</h1>
      <p className="apoio">Questão {q.numero} da {nomeEdicao(edicao)}, banca {edicao.banca}</p>
      <div className="enunciado"><Marcado md={q.enunciado_md} q={q} /></div>
      <Alternativas q={q} ordem={[...LETRAS]} escolhida={escolhida} corrigida={corrigida} aoEscolher={setEscolhida} />
      <div className="acoes-linha">
        {corrigida ? <Link className="botao principal" to="/simulados/novo">Fazer um simulado rápido</Link>
          : <button className="botao principal" disabled={!escolhida} onClick={() => setCorrigida(true)}>Conferir</button>}
        <Link className="botao contorno" to="/inicio">Ir para o início</Link>
      </div>
      <h2>O que há aqui</h2>
      <ul className="lista">
        <li>{indice.edicoes.length} provas oficiais, de {Math.min(...indice.edicoes.map((e) => e.ano))} a {Math.max(...indice.edicoes.map((e) => e.ano))}, com {indice.questoes.length.toLocaleString("pt-BR")} questões e gabarito.</li>
        <li>Simulados de 50 questões com a mesma divisão de disciplinas das provas recentes.</li>
        <li>Sem cadastro obrigatório: suas respostas ficam salvas neste aparelho{TEM_NUVEM && ", e uma conta gratuita leva o progresso para os outros"}.</li>
      </ul>
      <Rodape />
    </main>
  );
}
