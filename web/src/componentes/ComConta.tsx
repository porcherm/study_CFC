import { Navigate, Outlet, useLocation } from "react-router";
import { jaEntrou, useLiberado } from "../dados/conta.ts";

/** Telas de estudo: quem está sem conta cria ou abre a sua e volta para onde ia. */
export function ComConta() {
  const { pathname, search, hash } = useLocation();
  return useLiberado() ? <Outlet /> : <Navigate to="/entrar" replace state={{ de: pathname + search + hash, criar: !jaEntrou() }} />;
}
