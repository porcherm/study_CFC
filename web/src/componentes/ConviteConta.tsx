import { Link, useLocation } from "react-router";
import { TEM_NUVEM, useConta } from "../dados/conta.ts";
import { perfil, useAtividade } from "../dados/estudo.ts";
import { chaveDia } from "../nucleo/dias.ts";
import { podeConvidar } from "../nucleo/dominio.ts";

/** A conta só é oferecida depois que há algo a guardar. */
export function ConviteConta() {
  const conta = useConta(), { recusas } = perfil.usar(), { dias } = useAtividade(), { pathname } = useLocation(), hoje = chaveDia(Date.now());
  if (!TEM_NUVEM || conta.estado !== "fora" || !podeConvidar(recusas, dias)) return null;
  return (
    <section className="acao" aria-labelledby="convite">
      <h2 id="convite">Guarde seu progresso</h2>
      <p className="apoio">Com uma conta gratuita, ele aparece nos seus outros aparelhos e não se perde se você limpar o navegador.</p>
      <div className="acoes-linha">
        <Link className="botao contorno" to="/entrar" state={{ de: pathname, criar: true }}>Criar conta</Link>
        <button className="botao" onClick={() => perfil.mudar((p) => ({ ...p, recusas: [...p.recusas, hoje] }))}>Agora não</button>
      </div>
    </section>
  );
}
