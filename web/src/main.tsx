import { QueryClient, QueryClientProvider, QueryErrorResetBoundary } from "@tanstack/react-query";
import { StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, Link, Outlet, RouterProvider, useRouteError, useRevalidator } from "react-router";
import { Carregando, Falha } from "./componentes/basicos.tsx";
import { Moldura } from "./componentes/Moldura.tsx";
import "./estilos/tailwind.css";
import "./estilos/componentes.css";
import { Inicio } from "./telas/Inicio.tsx";
import { NovoSimulado } from "./telas/NovoSimulado.tsx";
import { Prova, Provas } from "./telas/Provas.tsx";
import { Publica } from "./telas/Publica.tsx";
import { Resolver } from "./telas/Resolver.tsx";
import { Resultado } from "./telas/Resultado.tsx";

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

const rotas = createBrowserRouter([{
  element: <Espera />, errorElement: <Erro />, children: [
    { path: "/", element: <Publica /> },
    { path: "/simulado/:id", element: <Resolver /> },
    {
      element: <Moldura />, children: [
        { path: "/inicio", element: <Inicio /> },
        { path: "/provas", element: <Provas /> },
        { path: "/provas/:edicao", element: <Prova /> },
        { path: "/simulados/novo", element: <NovoSimulado /> },
        { path: "/simulado/:id/resultado", element: <Resultado /> },
        { path: "*", element: <><h1>Página não encontrada</h1><p><Link to="/inicio">Ir para o início</Link></p></> },
      ],
    },
  ],
}]);

createRoot(document.getElementById("raiz")!).render(
  <StrictMode><QueryClientProvider client={new QueryClient()}><RouterProvider router={rotas} /></QueryClientProvider></StrictMode>);
