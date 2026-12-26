import { Link, Outlet, ScrollRestoration, useLocation } from "react-router";
import { useFalhaAoSalvar } from "../dados/guardado.ts";
import { Icone } from "./basicos.tsx";

export function trocarTema() {
  const novo = document.documentElement.dataset.tema === "escuro" ? "claro" : "escuro";
  document.documentElement.dataset.tema = novo;
  try { localStorage.setItem("tema", novo); } catch { /* vale só até fechar a página */ }
}

export const FalhaAoSalvar = () => useFalhaAoSalvar()
  ? <p className="faixa" role="alert">O navegador não deixou salvar. Se fechar esta página, você perde o que respondeu. Libere espaço ou saia da janela anônima.</p> : null;

export const Rodape = () => (
  <footer className="rodape">
    <p>Site independente, sem vínculo com o CFC, os CRCs ou a FGV. As questões vêm das provas oficiais, com a fonte indicada em cada prova.</p>
    <p className="linha-topo"><button className="botao" onClick={trocarTema}><Icone nome="tema" />Trocar tema</button> <Link to="/conta">Seus dados</Link></p>
  </footer>
);

/** Cada item acende também nas telas que ficam dentro dele. */
const MENU = [
  ["/inicio", "inicio", "Início", /^\/inicio/], ["/provas", "provas", "Provas", /^\/(provas|simulado)/],
  ["/estudar", "estudar", "Estudar", /^\/(estudar|edital|plano|erros|treino|quest|biblioteca)/], ["/cartoes", "cartoes", "Cartões", /^\/cartoes/],
  ["/desempenho", "desempenho", "Desempenho", /^\/desempenho/],
] as const;

export function Moldura() {
  const { pathname } = useLocation();
  return (
    <div className="moldura">
      <a className="pular" href="#conteudo">Ir para o conteúdo</a>
      <nav className="barra nav" aria-label="Principal">
        {MENU.map(([para, icone, nome, dentro]) => <Link key={para} className="item" to={para} aria-current={dentro.test(pathname) ? (pathname === para ? "page" : "true") : undefined}><Icone nome={icone} />{nome}</Link>)}
      </nav>
      <main id="conteudo" className="pagina"><FalhaAoSalvar /><Outlet /><Rodape /></main>
      <ScrollRestoration />
    </div>
  );
}
