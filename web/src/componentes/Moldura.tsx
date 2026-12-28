import { Link, Outlet, ScrollRestoration, useLocation } from "react-router";
import { useSyncExternalStore } from "react";
import { useLiberado } from "../dados/conta.ts";
import { useFalhaAoSalvar } from "../dados/guardado.ts";
import { Icone } from "./basicos.tsx";

export function trocarTema() {
  const novo = document.documentElement.dataset.tema === "escuro" ? "claro" : "escuro";
  document.documentElement.dataset.tema = novo;
  try { localStorage.setItem("tema", novo); } catch { /* vale só até fechar a página */ }
}

export const FalhaAoSalvar = () => useFalhaAoSalvar()
  ? <p className="faixa" role="alert">O navegador não deixou salvar. Se fechar esta página, você perde o que respondeu. Libere espaço ou saia da janela anônima.</p> : null;

const ouvirRede = (f: () => void) => { addEventListener("online", f); addEventListener("offline", f); return () => { removeEventListener("online", f); removeEventListener("offline", f); }; };
export const SemInternet = () => (
  <div role="status">{!useSyncExternalStore(ouvirRede, () => navigator.onLine) && <p className="faixa">Sem internet. Pode continuar: tudo fica salvo neste aparelho.</p>}</div>
);

export const Rodape = () => (
  <footer className="rodape">
    <p>Site independente, sem vínculo com o CFC, os CRCs ou a FGV. As questões vêm das provas oficiais, com a fonte indicada em cada prova.</p>
    <p className="linha-topo"><button className="botao" onClick={trocarTema}><Icone nome="tema" />Trocar tema</button> {import.meta.env.DEV && <Link to="/admin">Administração</Link>} <Link to="/termos">Termos</Link> <Link to="/privacidade">Privacidade</Link> <Link to="/conta">Seus dados</Link></p>
  </footer>
);

/** Cada item acende também nas telas que ficam dentro dele. */
const MENU = [
  ["/inicio", "inicio", "Início", /^\/inicio/], ["/provas", "provas", "Provas", /^\/(provas|simulado)/],
  ["/estudar", "estudar", "Estudar", /^\/(estudar|edital|plano|erros|treino|quest|desafios|biblioteca|carteirinha)/], ["/caderno", "livro", "Caderno", /^\/caderno/], ["/cartoes", "cartoes", "Cartões", /^\/cartoes/],
  ["/desempenho", "desempenho", "Desempenho", /^\/desempenho/],
] as const;

export function Moldura() {
  const { pathname } = useLocation(), liberado = useLiberado();
  return (
    <div className={`moldura ${liberado ? "" : "sem-menu"}`}>
      <a className="pular" href="#conteudo">Ir para o conteúdo</a>
      {liberado && <nav className="barra nav" aria-label="Principal">
        {MENU.map(([para, icone, nome, dentro]) => <Link key={para} className="item" to={para} aria-current={dentro.test(pathname) ? (pathname === para ? "page" : "true") : undefined}><Icone nome={icone} />{nome}</Link>)}
      </nav>}
      <main id="conteudo" className="pagina">{!liberado && <header className="marca-topo"><Link className="titulo" to="/">Estudo para o Exame de Suficiência</Link></header>}<FalhaAoSalvar /><SemInternet /><Outlet /><Rodape /></main>
      <ScrollRestoration />
    </div>
  );
}
