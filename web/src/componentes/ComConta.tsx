import { Navigate, Outlet, useLocation } from "react-router";
import { jaEntrou, useConta, useLiberado } from "../dados/conta.ts";
import { aceite, VERSAO } from "../dados/estudo.ts";

/** Telas de estudo: quem está sem conta cria ou abre a sua, aceita os termos e volta para onde ia. */
export function ComConta() {
  const { pathname, search, hash } = useLocation(), de = pathname + search + hash;
  const liberado = useLiberado(), { email, estado } = useConta(), { versao } = aceite.usar();
  if (!liberado) return <Navigate to="/entrar" replace state={{ de, criar: !jaEntrou() }} />;
  // Durante a sincronização, o aceite feito em outro aparelho ainda pode estar chegando.
  if (email && versao !== VERSAO && estado !== "abrindo" && estado !== "enviando") return <Navigate to="/aceite" replace state={{ de }} />;
  return <Outlet />;
}
