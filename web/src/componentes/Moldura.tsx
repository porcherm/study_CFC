import { NavLink, Outlet, ScrollRestoration } from "react-router";
import { useFalhaAoSalvar } from "../dados/sessoes.ts";
import { Icone } from "./basicos.tsx";

function trocarTema() {
  const novo = document.documentElement.dataset.tema === "escuro" ? "claro" : "escuro";
  document.documentElement.dataset.tema = novo;
  try { localStorage.setItem("tema", novo); } catch { /* vale só até fechar a página */ }
}

export const FalhaAoSalvar = () => useFalhaAoSalvar()
  ? <p className="faixa" role="alert">O navegador não deixou salvar. Se fechar esta página, você perde o que respondeu. Libere espaço ou saia da janela anônima.</p> : null;

export const Rodape = () => (
  <footer className="rodape">
    <p>Site independente, sem vínculo com o CFC, os CRCs ou a FGV. As questões vêm das provas oficiais, com a fonte indicada em cada prova.</p>
    <button className="botao" onClick={trocarTema}><Icone nome="tema" />Trocar tema</button>
  </footer>
);

export function Moldura() {
  return (
    <div className="moldura">
      <a className="pular" href="#conteudo">Ir para o conteúdo</a>
      <nav className="barra nav" aria-label="Principal">
        <NavLink className="item" to="/inicio"><Icone nome="inicio" />Início</NavLink>
        <NavLink className="item" to="/provas"><Icone nome="provas" />Provas</NavLink>
        <NavLink className="item" to="/simulados/novo"><Icone nome="simulados" />Simulados</NavLink>
      </nav>
      <main id="conteudo" className="pagina"><FalhaAoSalvar /><Outlet /><Rodape /></main>
      <ScrollRestoration />
    </div>
  );
}
