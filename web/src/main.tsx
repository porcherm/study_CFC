import { QueryClient, QueryClientProvider, QueryErrorResetBoundary } from "@tanstack/react-query";
import { StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, Link, Outlet, RouterProvider, useRouteError, useRevalidator } from "react-router";
import { ComConta } from "./componentes/ComConta.tsx";
import { Carregando, Falha } from "./componentes/basicos.tsx";
import { Moldura } from "./componentes/Moldura.tsx";
import "./estilos/tailwind.css";
import "./estilos/componentes.css";
import "./estilos/vida.css";
import { retomarConta } from "./dados/conta.ts";
import { Publica } from "./telas/Publica.tsx";

function Erro() {
  console.error(useRouteError());
  const { revalidate } = useRevalidator();
  return (
    <QueryErrorResetBoundary>
      {({ reset }) => <main className="pagina"><Falha tentar={() => { reset(); revalidate(); }} /></main>}
    </QueryErrorResetBoundary>
  );
}
const Espera = () => <Suspense fallback={<main className="pagina"><Carregando /></main>}><Outlet /></Suspense>;

// Sem internet, os arquivos saem do aparelho: a consulta não deve esperar a conexão.
const clienteDeDados = new QueryClient({ defaultOptions: { queries: { networkMode: "always" } } });
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  const registrar = () => void navigator.serviceWorker.register("/sw.js").catch((e) => console.error("sem uso offline:", e));
  // O "load" pode acontecer antes deste módulo rodar; aí esperar por ele deixaria o site sem uso offline.
  if (document.readyState === "complete") registrar(); else addEventListener("load", registrar);
}

retomarConta();

const rotas = createBrowserRouter([{
  element: <Espera />, hydrateFallbackElement: <main className="pagina"><Carregando /></main>, errorElement: <Erro />, children: [
    { path: "/", element: <Publica /> },
    { path: "/comecar", lazy: () => import("./telas/Comecar.tsx").then((m) => ({ Component: m.Comecar })) },
    { element: <ComConta />, children: [{ path: "/simulado/:id", lazy: () => import("./telas/Resolver.tsx").then((m) => ({ Component: m.Resolver })) }] },
    {
      element: <Moldura />, children: [
        { element: <ComConta />, children: [
          { path: "/inicio", lazy: () => import("./telas/Inicio.tsx").then((m) => ({ Component: m.Inicio })) },
          { path: "/provas", lazy: () => import("./telas/Provas.tsx").then((m) => ({ Component: m.Provas })) },
          { path: "/provas/:edicao/imprimir", lazy: () => import("./telas/Imprimir.tsx").then((m) => ({ Component: m.ImprimirProva })) },
          { path: "/simulado/:id/imprimir", lazy: () => import("./telas/Imprimir.tsx").then((m) => ({ Component: m.ImprimirSimulado })) },
          { path: "/carteirinha", lazy: () => import("./telas/Carteirinha.tsx").then((m) => ({ Component: m.Carteirinha })) },
          { path: "/provas/:edicao", lazy: () => import("./telas/Provas.tsx").then((m) => ({ Component: m.Prova })) },
          { path: "/simulados/novo", lazy: () => import("./telas/NovoSimulado.tsx").then((m) => ({ Component: m.NovoSimulado })) },
          { path: "/simulado/:id/resultado", lazy: () => import("./telas/Resultado.tsx").then((m) => ({ Component: m.Resultado })) },
          { path: "/caderno", lazy: () => import("./telas/Caderno.tsx") },
          { path: "/estudar", lazy: () => import("./telas/Estudar.tsx").then((m) => ({ Component: m.Estudar })) },
          { path: "/estudar/:disciplina", lazy: () => import("./telas/Estudar.tsx").then((m) => ({ Component: m.Trilha })) },
          { path: "/estudar/:disciplina/:tema", lazy: () => import("./telas/Estudar.tsx").then((m) => ({ Component: m.Tema })) },
          { path: "/edital", lazy: () => import("./telas/Estudar.tsx").then((m) => ({ Component: m.Edital })) },
          { path: "/plano", lazy: () => import("./telas/Plano.tsx").then((m) => ({ Component: m.Plano })) },
          { path: "/erros", lazy: () => import("./telas/Erros.tsx").then((m) => ({ Component: m.Erros })) },
          { path: "/cartoes", lazy: () => import("./telas/Cartoes.tsx").then((m) => ({ Component: m.Cartoes })) },
          { path: "/cartoes/baralho/:nome", lazy: () => import("./telas/Cartoes.tsx").then((m) => ({ Component: m.Baralho })) },
          { path: "/cartoes/revisar", lazy: () => import("./telas/Cartoes.tsx").then((m) => ({ Component: m.Revisar })) },
          { path: "/treino", lazy: () => import("./telas/Treino.tsx").then((m) => ({ Component: m.Treinos })) },
          { path: "/treino/:ferramenta", lazy: () => import("./telas/Treino.tsx").then((m) => ({ Component: m.Treino })) },
          { path: "/questoes", lazy: () => import("./telas/Questoes.tsx").then((m) => ({ Component: m.Questoes })) },
          { path: "/questao/:id", lazy: () => import("./telas/Questoes.tsx").then((m) => ({ Component: m.QuestaoUnica })) },
          { path: "/biblioteca", lazy: () => import("./telas/Biblioteca.tsx").then((m) => ({ Component: m.Biblioteca })) },
          { path: "/desempenho", lazy: () => import("./telas/Desempenho.tsx").then((m) => ({ Component: m.Desempenho })) },
          { path: "/desafios", lazy: () => import("./telas/Desafios.tsx").then((m) => ({ Component: m.Desafios })) },
        ] },
        { path: "/conta", lazy: () => import("./telas/Conta.tsx").then((m) => ({ Component: m.Conta })) },
        { path: "/entrar", lazy: () => import("./telas/Entrar.tsx").then((m) => ({ Component: m.Entrar })) },
        { path: "/privacidade", lazy: () => import("./telas/Legal.tsx").then((m) => ({ Component: m.Privacidade })) },
        { path: "/termos", lazy: () => import("./telas/Legal.tsx").then((m) => ({ Component: m.Termos })) },
        { path: "/aceite", lazy: () => import("./telas/Entrar.tsx").then((m) => ({ Component: m.Aceite })) },
        ...(import.meta.env.DEV ? [
          { path: "/admin", lazy: () => import("./telas/Admin.tsx").then((m) => ({ Component: m.Admin })) },
          { path: "/admin/:id", lazy: () => import("./telas/Admin.tsx").then((m) => ({ Component: m.AdminQuestao })) },
        ] : []),
        { path: "*", element: <><h1>Página não encontrada</h1><p><Link to="/inicio">Ir para o início</Link></p></> },
      ],
    },
  ],
}]);

createRoot(document.getElementById("raiz")!).render(
  <StrictMode><QueryClientProvider client={clienteDeDados}><RouterProvider router={rotas} /></QueryClientProvider></StrictMode>);
